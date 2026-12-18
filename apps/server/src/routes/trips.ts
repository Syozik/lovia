import { zValidator } from "@hono/zod-validator";
import type { Audience, BookingDraft, TripSummary } from "@lovia/domain";
import { isoDay } from "@lovia/domain";
import {
    documentPatchSchema,
    lofitToggleSchema,
    MAX_DOCUMENT_BYTES,
    MAX_MEMBERS,
    newDocumentSchema,
    newExpenseSchema,
    newMemberSchema,
    newPlanItemSchema,
    newTodoSchema,
    newTripSchema,
    bookingFileSchema,
    ideaPatchSchema,
    newIdeaSchema,
    todoPatchSchema,
    tripPatchSchema,
    newOptionSchema, voteSchema,
} from "@lovia/domain/schemas";
import { and, asc, eq, gt, inArray, lt, ne, or } from "drizzle-orm";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import type { AuthEnv } from "../auth/session";
import { readBooking } from "../booking";
import { db } from "../db/client";
import { canSee } from "../db/mappers";
import {
    documentShares,
    documents,
    expenseShares,
    expenses,
    ideaOptions,
    ideas,
    planItems,
    todos,
    tripMembers,
    trips,
} from "../db/schema";
import { documentFile } from "../documentFile";
import { invalidBody } from "../http";
import { linkOf, release } from "../lofit";
import { files, sniffMime } from "../storage";
import { addOption, castVote, loadTrip, synced, writeExpense } from "../tripData";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function notFound(what: string): HTTPException {
    return new HTTPException(404, { message: `${what} not found` });
}

async function ownedTrip(userId: string, id: string) {
    if (!UUID.test(id)) throw notFound("Trip");
    const [row] = await db
        .select()
        .from(trips)
        .where(and(eq(trips.id, id), eq(trips.userId, userId)))
        .limit(1);
    if (!row) throw notFound("Trip");
    return row;
}

type MemberRow = typeof tripMembers.$inferSelect;

async function memberTrip(userId: string, id: string) {
    if (!UUID.test(id)) throw notFound("Trip");
    const [found] = await db
        .select({ row: trips, me: tripMembers })
        .from(tripMembers)
        .innerJoin(trips, eq(trips.id, tripMembers.tripId))
        .where(and(eq(tripMembers.tripId, id), eq(tripMembers.userId, userId)))
        .limit(1);
    if (!found) throw notFound("Trip");
    return found;
}

async function visibleDocument(tripId: string, documentId: string, me: MemberRow) {
    const document = await ownedDocument(tripId, documentId);
    const shares = await db
        .select({ memberId: documentShares.memberId })
        .from(documentShares)
        .where(eq(documentShares.documentId, document.id));
    if (!canSee(document, shares.map((share) => share.memberId), me)) throw notFound("Document");
    return { document, mine: document.addedBy === me.id || me.isOwner };
}

async function ownExpense(tripId: string, expenseId: string, me: MemberRow) {
    if (!UUID.test(expenseId)) throw notFound("Expense");
    const [expense] = await db
        .select()
        .from(expenses)
        .where(and(eq(expenses.id, expenseId), eq(expenses.tripId, tripId)))
        .limit(1);
    if (!expense) throw notFound("Expense");
    if (!me.isOwner && expense.addedBy !== me.id) {
        throw new HTTPException(403, { message: "Only whoever added this can change it" });
    }
    return expense;
}

async function friendsOf(tripId: string, audience: Audience, meId: string): Promise<string[]> {
    if (audience === "all") return [];
    const friends = await db
        .select({ id: tripMembers.id })
        .from(tripMembers)
        .where(and(eq(tripMembers.tripId, tripId), ne(tripMembers.id, meId)));
    const known = new Set(friends.map((friend) => friend.id));
    const picked = [...new Set(audience)];
    if (picked.some((memberId) => !known.has(memberId))) {
        throw new HTTPException(400, { message: "That person is not on this trip" });
    }
    return picked;
}

function parseAudience(text: string): Audience {
    if (text === "all") return "all";
    const ids = text.split(",").filter(Boolean);
    if (ids.some((id) => !UUID.test(id))) throw new HTTPException(400, { message: "That person is not on this trip" });
    return ids;
}

function newLinkToken(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function memberOn(tripId: string, memberId: string) {
    if (!UUID.test(memberId)) throw notFound("Person");
    const [member] = await db
        .select()
        .from(tripMembers)
        .where(and(eq(tripMembers.id, memberId), eq(tripMembers.tripId, tripId)))
        .limit(1);
    if (!member) throw notFound("Person");
    return member;
}

async function friendOn(tripId: string, memberId: string) {
    const member = await memberOn(tripId, memberId);
    if (member.isOwner) throw new HTTPException(400, { message: "You do not need a link to your own trip" });
    return member;
}

async function ownedDocument(tripId: string, documentId: string) {
    if (!UUID.test(documentId)) throw notFound("Document");
    const [row] = await db
        .select()
        .from(documents)
        .where(and(eq(documents.id, documentId), eq(documents.tripId, tripId)))
        .limit(1);
    if (!row) throw notFound("Document");
    return row;
}

export const tripsRoute = new Hono<AuthEnv>()
    .get("/", async (c) => {
        const mine = await db
            .select({ row: trips })
            .from(tripMembers)
            .innerJoin(trips, eq(trips.id, tripMembers.tripId))
            .where(eq(tripMembers.userId, c.var.userId))
            .orderBy(asc(trips.startsOn));
        const rows = mine.map((entry) => entry.row);
        if (rows.length === 0) return c.json<TripSummary[]>([]);

        const ids = rows.map((row) => row.id);
        const [members, plan, list] = await Promise.all([
            db.select().from(tripMembers).where(inArray(tripMembers.tripId, ids)).orderBy(asc(tripMembers.position)),
            db.select({ tripId: planItems.tripId }).from(planItems).where(inArray(planItems.tripId, ids)),
            db.select({ tripId: todos.tripId, done: todos.done }).from(todos).where(inArray(todos.tripId, ids)),
        ]);

        return c.json<TripSummary[]>(
            rows.map((row) => {
                const own = list.filter((todo) => todo.tripId === row.id);
                return {
                    id: row.id,
                    name: row.name,
                    startsOn: row.startsOn,
                    endsOn: row.endsOn,
                    budget: row.budget,
                    archived: row.archivedAt !== null,
                    role: row.userId === c.var.userId ? "owner" : "member",
                    memberNames: members.filter((member) => member.tripId === row.id).map((member) => member.name),
                    planCount: plan.filter((item) => item.tripId === row.id).length,
                    todoCount: own.length,
                    todoDone: own.filter((todo) => todo.done).length,
                };
            }),
        );
    })
    .post(
        "/",
        zValidator("json", newTripSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { id, name, startsOn, endsOn, budget, members } = c.req.valid("json");
            const userId = c.var.userId;

            if (id) {
                const [same] = await db.select().from(trips).where(eq(trips.id, id)).limit(1);
                if (same && same.userId !== userId) throw new HTTPException(409, { message: "That trip already exists" });
                if (same) return c.json(await loadTrip(same), 200);
            }

            const row = await db.transaction(async (tx) => {
                const [created] = await tx
                    .insert(trips)
                    .values({ ...(id ? { id } : {}), userId, name, startsOn, endsOn, budget })
                    .returning();
                if (!created) throw new Error("Creating a trip returned no row.");

                await tx.insert(tripMembers).values([
                    { tripId: created.id, name: c.var.userName, isOwner: true, position: 0, userId },
                    ...members.map((member, index) => ({ tripId: created.id, name: member, position: index + 1 })),
                ]);

                return created;
            });

            return c.json(await loadTrip(row), 201);
        },
    )
    .get("/:id", async (c) => {
        const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
        return c.json(await loadTrip(row, me.id));
    })
    .patch(
        "/:id",
        zValidator("json", tripPatchSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const row = await ownedTrip(c.var.userId, c.req.param("id"));
            const patch = c.req.valid("json");
            const startsOn = patch.startsOn ?? row.startsOn;
            const endsOn = patch.endsOn ?? row.endsOn;
            if (endsOn < startsOn) throw new HTTPException(400, { message: "The trip ends before it starts." });

            if (startsOn !== row.startsOn || endsOn !== row.endsOn) {
                const [outside] = await db
                    .select({ id: planItems.id })
                    .from(planItems)
                    .where(and(eq(planItems.tripId, row.id), or(lt(planItems.day, startsOn), gt(planItems.day, endsOn))))
                    .limit(1);
                if (outside) {
                    throw new HTTPException(400, { message: "Some plan items fall outside those dates. Move or remove them first." });
                }
            }

            const [updated] = await db
                .update(trips)
                .set({
                    startsOn,
                    endsOn,
                    ...(patch.name === undefined ? {} : { name: patch.name }),
                    ...(patch.budget === undefined ? {} : { budget: patch.budget as typeof row.budget }),
                    ...(patch.stay === undefined ? {} : { stay: patch.stay }),
                    ...(patch.archived === undefined ? {} : { archivedAt: patch.archived ? new Date() : null }),
                })
                .where(eq(trips.id, row.id))
                .returning();
            const next = updated ?? row;
            return c.json(next.name === row.name ? await loadTrip(next) : await synced(next));
        },
    )
    .delete("/:id", async (c) => {
        const row = await ownedTrip(c.var.userId, c.req.param("id"));
        if (row.lofitSync) await release(c.var.userId, row.id);
        await db.delete(trips).where(eq(trips.id, row.id));
        await files().removeTrip(row.id);
        return c.json({ id: row.id });
    })
    .post(
        "/:id/plan",
        zValidator("json", newPlanItemSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const { id, day, time, name, note, fixed, documentId } = c.req.valid("json");
            if (day < row.startsOn || day > row.endsOn) {
                throw new HTTPException(400, { message: "That day is outside the trip" });
            }
            if (documentId) await visibleDocument(row.id, documentId, me);

            await db
                .insert(planItems)
                .values({ ...(id ? { id } : {}), tripId: row.id, day, time, name, note, fixed, documentId })
                .onConflictDoNothing();
            return c.json(await loadTrip(row, me.id), 201);
        },
    )
    .put(
        "/:id/plan/:itemId",
        zValidator("json", newPlanItemSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const itemId = c.req.param("itemId");
            if (!UUID.test(itemId)) throw notFound("Plan item");
            const { day, time, name, note, fixed, documentId } = c.req.valid("json");
            if (day < row.startsOn || day > row.endsOn) {
                throw new HTTPException(400, { message: "That day is outside the trip" });
            }
            if (documentId) await visibleDocument(row.id, documentId, me);

            const [updated] = await db
                .update(planItems)
                .set({ day, time, name, note, fixed, documentId })
                .where(and(eq(planItems.id, itemId), eq(planItems.tripId, row.id)))
                .returning({ id: planItems.id });
            if (!updated) throw notFound("Plan item");
            return c.json(await loadTrip(row, me.id));
        },
    )
    .delete("/:id/plan/:itemId", async (c) => {
        const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
        const itemId = c.req.param("itemId");
        if (!UUID.test(itemId)) throw notFound("Plan item");
        await db.delete(planItems).where(and(eq(planItems.id, itemId), eq(planItems.tripId, row.id)));
        return c.json(await loadTrip(row, me.id));
    })
    .post(
        "/:id/todos",
        zValidator("json", newTodoSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const { id, name, due, ownerId, shared } = c.req.valid("json");

            if (ownerId) {
                const [member] = await db
                    .select({ id: tripMembers.id })
                    .from(tripMembers)
                    .where(and(eq(tripMembers.id, ownerId), eq(tripMembers.tripId, row.id)))
                    .limit(1);
                if (!member) throw new HTTPException(400, { message: "That person is not on this trip" });
            }

            await db
                .insert(todos)
                .values({ ...(id ? { id } : {}), tripId: row.id, name, due, ownerId, shared })
                .onConflictDoNothing();
            return c.json(await loadTrip(row, me.id), 201);
        },
    )
    .patch(
        "/:id/todos/:todoId",
        zValidator("json", todoPatchSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const todoId = c.req.param("todoId");
            if (!UUID.test(todoId)) throw notFound("To-do");

            const patch = c.req.valid("json");
            if (patch.ownerId) await memberOn(row.id, patch.ownerId);
            const [updated] = await db
                .update(todos)
                .set({
                    ...(patch.done === undefined ? {} : { done: patch.done }),
                    ...(patch.name === undefined ? {} : { name: patch.name }),
                    ...(patch.due === undefined ? {} : { due: patch.due }),
                    ...(patch.ownerId === undefined ? {} : { ownerId: patch.ownerId }),
                })
                .where(and(eq(todos.id, todoId), eq(todos.tripId, row.id)))
                .returning({ id: todos.id });
            if (!updated) throw notFound("To-do");
            return c.json(await loadTrip(row, me.id));
        },
    )
    .delete("/:id/todos/:todoId", async (c) => {
        const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
        const todoId = c.req.param("todoId");
        if (!UUID.test(todoId)) throw notFound("To-do");
        await db.delete(todos).where(and(eq(todos.id, todoId), eq(todos.tripId, row.id)));
        return c.json(await loadTrip(row, me.id));
    })
    .post(
        "/:id/documents",
        bodyLimit({
            maxSize: MAX_DOCUMENT_BYTES + 64 * 1024,
            onError: (c) => c.json({ error: "Files can be up to 15 MB." }, 413),
        }),
        zValidator("form", newDocumentSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const { id, name, kind, file } = c.req.valid("form");
            const audience = parseAudience(c.req.valid("form").sharedWith);
            const sharedWith = await friendsOf(row.id, audience, me.id);

            const bytes = new Uint8Array(await file.arrayBuffer());
            const mime = sniffMime(bytes);
            if (!mime) throw new HTTPException(400, { message: "Add a PDF or a JPEG, PNG or WebP image." });

            const [created] = await db
                .insert(documents)
                .values({
                    ...(id ? { id } : {}),
                    tripId: row.id,
                    name,
                    kind,
                    mime,
                    size: bytes.length,
                    sharedWithAll: audience === "all",
                    addedBy: me.id,
                })
                .onConflictDoNothing()
                .returning({ id: documents.id });
            if (created) {
                try {
                    if (sharedWith.length > 0) {
                        await db
                            .insert(documentShares)
                            .values(sharedWith.map((memberId) => ({ documentId: created.id, memberId })));
                    }
                    await files().save(row.id, created.id, bytes);
                } catch (error) {
                    await db.delete(documents).where(eq(documents.id, created.id));
                    throw error;
                }
            }
            return c.json(await loadTrip(row, me.id), 201);
        },
    )
    .post(
        "/:id/bookings/read",
        bodyLimit({
            maxSize: MAX_DOCUMENT_BYTES + 64 * 1024,
            onError: (c) => c.json({ error: "Files can be up to 15 MB." }, 413),
        }),
        zValidator("form", bookingFileSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row } = await memberTrip(c.var.userId, c.req.param("id"));
            const bytes = new Uint8Array(await c.req.valid("form").file.arrayBuffer());
            const mime = sniffMime(bytes);
            if (!mime) throw new HTTPException(400, { message: "Add a PDF or a JPEG, PNG or WebP image." });

            let binary = "";
            for (let at = 0; at < bytes.length; at += 0x8000) {
                binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
            }
            return c.json<BookingDraft>(
                await readBooking({ data: btoa(binary), mime, trip: row, today: isoDay(new Date()) }),
            );
        },
    )
    .get("/:id/documents/:documentId/file", async (c) => {
        const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
        const { document } = await visibleDocument(row.id, c.req.param("documentId"), me);
        return documentFile(document, Boolean(c.req.query("download")), "private, max-age=3600");
    })
    .patch(
        "/:id/documents/:documentId",
        zValidator("json", documentPatchSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const { document, mine } = await visibleDocument(row.id, c.req.param("documentId"), me);
            if (!mine) throw new HTTPException(403, { message: "Only whoever added this can change who sees it" });
            const audience = c.req.valid("json").sharedWith;
            const sharedWith = await friendsOf(row.id, audience, document.addedBy ?? me.id);

            await db.transaction(async (tx) => {
                await tx.update(documents).set({ sharedWithAll: audience === "all" }).where(eq(documents.id, document.id));
                await tx.delete(documentShares).where(eq(documentShares.documentId, document.id));
                if (sharedWith.length > 0) {
                    await tx.insert(documentShares).values(sharedWith.map((memberId) => ({ documentId: document.id, memberId })));
                }
            });
            return c.json(await loadTrip(row, me.id));
        },
    )
    .post(
        "/:id/members",
        zValidator("json", newMemberSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const row = await ownedTrip(c.var.userId, c.req.param("id"));
            const { name } = c.req.valid("json");

            const members = await db.select().from(tripMembers).where(eq(tripMembers.tripId, row.id));
            if (members.length >= MAX_MEMBERS) throw new HTTPException(400, { message: "This trip is full" });
            if (members.some((member) => member.name.toLowerCase() === name.toLowerCase())) {
                throw new HTTPException(400, { message: `${name} is already on this trip` });
            }

            const position = Math.max(...members.map((member) => member.position)) + 1;
            await db.insert(tripMembers).values({ tripId: row.id, name, position });
            return c.json(await synced(row), 201);
        },
    )
    .post("/:id/link", async (c) => {
        const row = await ownedTrip(c.var.userId, c.req.param("id"));
        const [updated] = await db.update(trips).set({ linkToken: newLinkToken() }).where(eq(trips.id, row.id)).returning();
        return c.json(await loadTrip(updated ?? row), 201);
    })
    .delete("/:id/link", async (c) => {
        const row = await ownedTrip(c.var.userId, c.req.param("id"));
        const [updated] = await db.update(trips).set({ linkToken: null }).where(eq(trips.id, row.id)).returning();
        return c.json(await loadTrip(updated ?? row));
    })
    .post("/:id/members/:memberId/link", async (c) => {
        const row = await ownedTrip(c.var.userId, c.req.param("id"));
        const member = await friendOn(row.id, c.req.param("memberId"));
        await db.update(tripMembers).set({ linkToken: newLinkToken() }).where(eq(tripMembers.id, member.id));
        return c.json(await loadTrip(row), 201);
    })
    .delete("/:id/members/:memberId/link", async (c) => {
        const row = await ownedTrip(c.var.userId, c.req.param("id"));
        const member = await friendOn(row.id, c.req.param("memberId"));
        await db.update(tripMembers).set({ linkToken: null }).where(eq(tripMembers.id, member.id));
        return c.json(await loadTrip(row));
    })
    .delete("/:id/documents/:documentId", async (c) => {
        const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
        const { document, mine } = await visibleDocument(row.id, c.req.param("documentId"), me);
        if (!mine) throw new HTTPException(403, { message: "Only whoever added this can delete it" });
        await db.update(planItems).set({ documentId: null }).where(eq(planItems.documentId, document.id));
        await db.delete(documents).where(eq(documents.id, document.id));
        await files().remove(row.id, document.id);
        return c.json(await loadTrip(row, me.id));
    })
    .post(
        "/:id/expenses",
        zValidator("json", newExpenseSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const draft = c.req.valid("json");
            await writeExpense(row.id, draft, { id: draft.id, ...(me.isOwner ? {} : { addedBy: me.id }) });
            return c.json(await synced(row, me.id), 201);
        },
    )
    .put(
        "/:id/expenses/:expenseId",
        zValidator("json", newExpenseSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const expenseId = c.req.param("expenseId");
            await ownExpense(row.id, expenseId, me);
            await writeExpense(row.id, c.req.valid("json"), { replace: expenseId });
            return c.json(await synced(row, me.id));
        },
    )
    .delete("/:id/expenses/:expenseId", async (c) => {
        const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
        const expenseId = c.req.param("expenseId");
        await ownExpense(row.id, expenseId, me);
        await db.delete(expenses).where(and(eq(expenses.id, expenseId), eq(expenses.tripId, row.id)));
        return c.json(await synced(row, me.id));
    })
    .patch(
        "/:id/members/:memberId",
        zValidator("json", newMemberSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const row = await ownedTrip(c.var.userId, c.req.param("id"));
            const member = await memberOn(row.id, c.req.param("memberId"));
            const { name } = c.req.valid("json");

            const [taken] = await db
                .select({ id: tripMembers.id })
                .from(tripMembers)
                .where(and(eq(tripMembers.tripId, row.id), ne(tripMembers.id, member.id), eq(tripMembers.name, name)))
                .limit(1);
            if (taken) throw new HTTPException(400, { message: `${name} is already on this trip` });

            await db.update(tripMembers).set({ name }).where(eq(tripMembers.id, member.id));
            return c.json(await synced(row));
        },
    )
    .delete("/:id/members/:memberId", async (c) => {
        const row = await ownedTrip(c.var.userId, c.req.param("id"));
        const member = await memberOn(row.id, c.req.param("memberId"));
        if (member.isOwner) throw new HTTPException(400, { message: "You can't remove yourself from your own trip" });

        const [paid] = await db
            .select({ id: expenses.id })
            .from(expenses)
            .where(and(eq(expenses.tripId, row.id), eq(expenses.paidBy, member.id)))
            .limit(1);
        const [shared] = await db
            .select({ id: expenseShares.expenseId })
            .from(expenseShares)
            .where(eq(expenseShares.memberId, member.id))
            .limit(1);
        if (paid || shared) {
            throw new HTTPException(409, {
                message: `${member.name} is part of this trip's expenses. Change or remove those first.`,
            });
        }

        await db.delete(tripMembers).where(eq(tripMembers.id, member.id));
        return c.json(await synced(row));
    })
    .post(
        "/:id/ideas",
        zValidator("json", newIdeaSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const { id, title, note, multi } = c.req.valid("json");
            const labels = [...new Set(c.req.valid("json").options)];
            const options = labels.length >= 2 ? labels : ["Yes", "No"];

            await db.transaction(async (tx) => {
                const [created] = await tx
                    .insert(ideas)
                    .values({ ...(id ? { id } : {}), tripId: row.id, title, note, multi })
                    .onConflictDoNothing()
                    .returning({ id: ideas.id });
                if (!created) return;
                await tx
                    .insert(ideaOptions)
                    .values(options.map((label, position) => ({ ideaId: created.id, label, position })));
            });
            return c.json(await loadTrip(row, me.id), 201);
        },
    )
    .patch(
        "/:id/ideas/:ideaId",
        zValidator("json", ideaPatchSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const row = await ownedTrip(c.var.userId, c.req.param("id"));
            const ideaId = c.req.param("ideaId");
            if (!UUID.test(ideaId)) throw notFound("Idea");
            await db
                .update(ideas)
                .set({ closed: c.req.valid("json").closed })
                .where(and(eq(ideas.id, ideaId), eq(ideas.tripId, row.id)));
            return c.json(await loadTrip(row));
        },
    )
    .delete("/:id/ideas/:ideaId", async (c) => {
        const row = await ownedTrip(c.var.userId, c.req.param("id"));
        const ideaId = c.req.param("ideaId");
        if (!UUID.test(ideaId)) throw notFound("Idea");
        await db.delete(ideas).where(and(eq(ideas.id, ideaId), eq(ideas.tripId, row.id)));
        return c.json(await loadTrip(row));
    })
    .post(
        "/:id/ideas/:ideaId/vote",
        zValidator("json", voteSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const ideaId = c.req.param("ideaId");
            if (!UUID.test(ideaId)) throw notFound("Idea");
            const { optionId, on } = c.req.valid("json");
            await castVote(row.id, ideaId, me.id, optionId, on);
            return c.json(await loadTrip(row, me.id));
        },
    )
    .post(
        "/:id/ideas/:ideaId/options",
        zValidator("json", newOptionSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const { row, me } = await memberTrip(c.var.userId, c.req.param("id"));
            const ideaId = c.req.param("ideaId");
            if (!UUID.test(ideaId)) throw notFound("Idea");
            await addOption(row.id, ideaId, c.req.valid("json").label);
            return c.json(await loadTrip(row, me.id), 201);
        },
    )
    .post("/:id/leave", async (c) => {
        const { me } = await memberTrip(c.var.userId, c.req.param("id"));
        if (me.isOwner) throw new HTTPException(400, { message: "You own this trip. Delete or archive it instead." });
        await db.update(tripMembers).set({ userId: null }).where(eq(tripMembers.id, me.id));
        return c.json({ left: true });
    })
    .delete("/:id/members/:memberId/account", async (c) => {
        const row = await ownedTrip(c.var.userId, c.req.param("id"));
        const member = await friendOn(row.id, c.req.param("memberId"));
        await db.update(tripMembers).set({ userId: null }).where(eq(tripMembers.id, member.id));
        return c.json(await loadTrip(row));
    })
    .post(
        "/:id/lofit",
        zValidator("json", lofitToggleSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const row = await ownedTrip(c.var.userId, c.req.param("id"));
            const { on } = c.req.valid("json");

            if (on) {
                const link = await linkOf(c.var.userId);
                if (!link) throw new HTTPException(409, { message: "Connect lofit first" });
                if (!link.accountId) throw new HTTPException(409, { message: "Pick the lofit account you pay from first" });
            } else if (row.lofitSync) {
                await release(c.var.userId, row.id);
            }

            const [updated] = await db
                .update(trips)
                .set({ lofitSync: on, lofitError: null, ...(on ? {} : { lofitSyncedAt: null }) })
                .where(eq(trips.id, row.id))
                .returning();
            return c.json(await synced(updated ?? row));
        },
    );
