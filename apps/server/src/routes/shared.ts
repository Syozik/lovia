import { zValidator } from "@hono/zod-validator";
import type { Cents, FriendTrip } from "@lovia/domain";
import { friendExpenseSchema, newOptionSchema, voteSchema } from "@lovia/domain/schemas";
import { and, asc, eq, exists, or } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { db } from "../db/client";
import { toExpenses, toIdeas, toPlanItem, toSharedDocument } from "../db/mappers";
import { documentShares, documents, expenses, trips, tripMembers } from "../db/schema";
import { documentFile } from "../documentFile";
import { invalidBody } from "../http";
import { addOption, castVote, loadParts, synced, writeExpense } from "../tripData";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const gone = () => new HTTPException(404, { message: "This link no longer works" });

export type Visitor = { tripId: string; memberId: string | null; name: string | null };

export async function visitor(token: string): Promise<Visitor> {
    if (!TOKEN.test(token)) throw gone();
    const [member] = await db
        .select()
        .from(tripMembers)
        .where(and(eq(tripMembers.linkToken, token), eq(tripMembers.isOwner, false)))
        .limit(1);
    if (member) return { tripId: member.tripId, memberId: member.id, name: member.name };

    const [trip] = await db.select({ id: trips.id }).from(trips).where(eq(trips.linkToken, token)).limit(1);
    if (!trip) throw gone();
    return { tripId: trip.id, memberId: null, name: null };
}

function visibleTo({ tripId, memberId }: Visitor) {
    const forEveryone = eq(documents.sharedWithAll, true);
    if (memberId === null) return and(eq(documents.tripId, tripId), forEveryone);
    return and(
        eq(documents.tripId, tripId),
        or(
            forEveryone,
            exists(
                db
                    .select({ memberId: documentShares.memberId })
                    .from(documentShares)
                    .where(and(eq(documentShares.documentId, documents.id), eq(documentShares.memberId, memberId))),
            ),
        ),
    );
}

async function view(who: Visitor): Promise<FriendTrip> {
    const [[trip], parts, docs] = await Promise.all([
        db.select().from(trips).where(eq(trips.id, who.tripId)).limit(1),
        loadParts(who.tripId),
        db.select().from(documents).where(visibleTo(who)).orderBy(asc(documents.createdAt)),
    ]);
    if (!trip) throw gone();
    const visible = new Set(docs.map((document) => document.id));

    return {
        name: trip.name,
        startsOn: trip.startsOn,
        endsOn: trip.endsOn,
        you: who.name,
        youId: who.memberId,
        owner: parts.members.find((person) => person.isOwner)?.name ?? "",
        tripId: trip.id,
        joinable:
            who.memberId === null
                ? parts.members
                      .filter((person) => !person.isOwner && person.userId === null)
                      .map((person) => ({ id: person.id, name: person.name }))
                : [],
        claimed: parts.members.some((person) => person.id === who.memberId && person.userId !== null),
        people: parts.members.map((person) => person.name),
        members: parts.members.map((person) => ({ id: person.id, name: person.name, isOwner: person.isOwner })),
        plan: parts.plan.map(toPlanItem).map((item) => ({
            ...item,
            documentId: item.documentId && visible.has(item.documentId) ? item.documentId : null,
        })),
        documents: docs.map(toSharedDocument),
        stay: trip.stay,
        ideas: toIdeas(parts),
        expenses: toExpenses(parts),
    };
}

async function personal(token: string): Promise<Visitor & { memberId: string }> {
    const who = await visitor(token);
    if (who.memberId === null) {
        throw new HTTPException(403, { message: "Ask for your own link to do this" });
    }
    return { ...who, memberId: who.memberId };
}

async function tripRow(tripId: string) {
    const [trip] = await db.select().from(trips).where(eq(trips.id, tripId)).limit(1);
    if (!trip) throw gone();
    return trip;
}

export const sharedRoute = new Hono()
    .get("/:token", async (c) => {
        const who = await visitor(c.req.param("token"));
        c.header("Cache-Control", "private, no-store");
        return c.json<FriendTrip>(await view(who));
    })
    .post(
        "/:token/expenses",
        zValidator("json", friendExpenseSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const who = await personal(c.req.param("token"));
            const trip = await tripRow(who.tripId);
            const { name, amount, day, sharedBy } = c.req.valid("json");
            await writeExpense(
                trip.id,
                { kind: "expense", name, amount: amount as Cents, day, paidBy: who.memberId, sharedBy },
                { addedBy: who.memberId },
            );
            await synced(trip);
            return c.json<FriendTrip>(await view(who), 201);
        },
    )
    .delete("/:token/expenses/:expenseId", async (c) => {
        const who = await personal(c.req.param("token"));
        const expenseId = c.req.param("expenseId");
        if (!UUID.test(expenseId)) throw new HTTPException(404, { message: "Expense not found" });
        const removed = await db
            .delete(expenses)
            .where(and(eq(expenses.id, expenseId), eq(expenses.tripId, who.tripId), eq(expenses.addedBy, who.memberId)))
            .returning({ id: expenses.id });
        if (removed.length === 0) throw new HTTPException(404, { message: "You can only remove what you added" });
        await synced(await tripRow(who.tripId));
        return c.json<FriendTrip>(await view(who));
    })
    .post(
        "/:token/ideas/:ideaId/vote",
        zValidator("json", voteSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const who = await personal(c.req.param("token"));
            const ideaId = c.req.param("ideaId");
            if (!UUID.test(ideaId)) throw new HTTPException(404, { message: "Idea not found" });
            const { optionId, on } = c.req.valid("json");
            await castVote(who.tripId, ideaId, who.memberId, optionId, on);
            return c.json<FriendTrip>(await view(who));
        },
    )
    .post(
        "/:token/ideas/:ideaId/options",
        zValidator("json", newOptionSchema, (result, c) => {
            if (!result.success) return invalidBody(c, result.error.issues);
        }),
        async (c) => {
            const who = await personal(c.req.param("token"));
            const ideaId = c.req.param("ideaId");
            if (!UUID.test(ideaId)) throw new HTTPException(404, { message: "Idea not found" });
            await addOption(who.tripId, ideaId, c.req.valid("json").label);
            return c.json<FriendTrip>(await view(who), 201);
        },
    )
    .get("/:token/documents/:documentId/file", async (c) => {
        const who = await visitor(c.req.param("token"));
        const documentId = c.req.param("documentId");
        if (!UUID.test(documentId)) throw new HTTPException(404, { message: "Document not found" });

        const [document] = await db
            .select()
            .from(documents)
            .where(and(eq(documents.id, documentId), visibleTo(who)))
            .limit(1);
        if (!document) throw new HTTPException(404, { message: "Document not found" });
        return documentFile(document, Boolean(c.req.query("download")), "private, no-store");
    });
