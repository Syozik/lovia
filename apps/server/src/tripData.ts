import type { NewExpense, Trip } from "@lovia/domain";
import { MAX_IDEA_OPTIONS } from "@lovia/domain/schemas";
import { and, asc, desc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { db } from "./db/client";
import { toTrip } from "./db/mappers";
import type { TripParts } from "./db/mappers";
import {
    documentShares,
    documents,
    expenseShares,
    expenses,
    ideaOptions,
    ideaVotes,
    ideas,
    planItems,
    todos,
    tripMembers,
    trips,
} from "./db/schema";
import { syncTrip } from "./lofit";

export type TripRow = typeof trips.$inferSelect;

export async function loadParts(tripId: string): Promise<TripParts> {
    const [members, plan, list, docs, spending, shares, docShares, allIdeas, options, votes] = await Promise.all([
        db.select().from(tripMembers).where(eq(tripMembers.tripId, tripId)).orderBy(asc(tripMembers.position)),
        db.select().from(planItems).where(eq(planItems.tripId, tripId)).orderBy(asc(planItems.day), asc(planItems.time)),
        db.select().from(todos).where(eq(todos.tripId, tripId)).orderBy(asc(todos.createdAt)),
        db.select().from(documents).where(eq(documents.tripId, tripId)).orderBy(asc(documents.createdAt)),
        db.select().from(expenses).where(eq(expenses.tripId, tripId)).orderBy(desc(expenses.day), desc(expenses.createdAt)),
        db
            .select({ expenseId: expenseShares.expenseId, memberId: expenseShares.memberId })
            .from(expenseShares)
            .innerJoin(expenses, eq(expenses.id, expenseShares.expenseId))
            .where(eq(expenses.tripId, tripId)),
        db
            .select({ documentId: documentShares.documentId, memberId: documentShares.memberId })
            .from(documentShares)
            .innerJoin(documents, eq(documents.id, documentShares.documentId))
            .where(eq(documents.tripId, tripId)),
        db.select().from(ideas).where(eq(ideas.tripId, tripId)).orderBy(asc(ideas.createdAt)),
        db
            .select({ id: ideaOptions.id, ideaId: ideaOptions.ideaId, label: ideaOptions.label, position: ideaOptions.position })
            .from(ideaOptions)
            .innerJoin(ideas, eq(ideas.id, ideaOptions.ideaId))
            .where(eq(ideas.tripId, tripId)),
        db
            .select({ ideaId: ideaVotes.ideaId, memberId: ideaVotes.memberId, optionId: ideaVotes.optionId })
            .from(ideaVotes)
            .innerJoin(ideas, eq(ideas.id, ideaVotes.ideaId))
            .where(eq(ideas.tripId, tripId)),
    ]);
    return {
        members,
        plan,
        todos: list,
        documents: docs,
        expenses: spending,
        shares,
        documentShares: docShares,
        ideas: allIdeas,
        ideaOptions: options,
        ideaVotes: votes,
    };
}

export async function loadTrip(row: TripRow, viewerId?: string): Promise<Trip> {
    return toTrip(row, await loadParts(row.id), viewerId);
}

const syncs = new Map<string, Promise<void>>();

function syncLater(tripId: string): void {
    const next = (syncs.get(tripId) ?? Promise.resolve())
        .then(async () => {
            const [fresh] = await db.select().from(trips).where(eq(trips.id, tripId)).limit(1);
            if (fresh?.lofitSync) await syncTrip(fresh.userId, await loadTrip(fresh));
        })
        .catch((error: unknown) => console.error("lofit sync failed", error))
        .finally(() => {
            if (syncs.get(tripId) === next) syncs.delete(tripId);
        });
    syncs.set(tripId, next);
}

export async function synced(row: TripRow, viewerId?: string): Promise<Trip> {
    if (!row.lofitSync) return loadTrip(row, viewerId);
    syncLater(row.id);
    return loadTrip(row, viewerId);
}

type ExpenseDraft = Pick<Required<NewExpense>, "kind" | "name" | "amount" | "day" | "paidBy" | "sharedBy">;

export async function writeExpense(
    tripId: string,
    draft: ExpenseDraft,
    target: { id?: string | undefined; replace?: string; addedBy?: string },
): Promise<void> {
    const sharedBy = [...new Set(draft.sharedBy)];
    const members = await db.select({ id: tripMembers.id }).from(tripMembers).where(eq(tripMembers.tripId, tripId));
    const known = new Set(members.map((member) => member.id));
    if (!known.has(draft.paidBy) || sharedBy.some((memberId) => !known.has(memberId))) {
        throw new HTTPException(400, { message: "That person is not on this trip" });
    }
    if (draft.kind === "payment" && (sharedBy.length !== 1 || sharedBy[0] === draft.paidBy)) {
        throw new HTTPException(400, { message: "A payment goes from one person to another" });
    }

    const values = { kind: draft.kind, name: draft.name, amount: draft.amount, day: draft.day, paidBy: draft.paidBy };
    await db.transaction(async (tx) => {
        let expenseId = target.replace;
        if (expenseId) {
            const [updated] = await tx
                .update(expenses)
                .set(values)
                .where(and(eq(expenses.id, expenseId), eq(expenses.tripId, tripId)))
                .returning({ id: expenses.id });
            if (!updated) throw new HTTPException(404, { message: "Expense not found" });
            await tx.delete(expenseShares).where(eq(expenseShares.expenseId, expenseId));
        } else {
            const [created] = await tx
                .insert(expenses)
                .values({ ...(target.id ? { id: target.id } : {}), tripId, ...values, addedBy: target.addedBy ?? null })
                .onConflictDoNothing()
                .returning({ id: expenses.id });
            if (!created) return;
            expenseId = created.id;
        }
        const id = expenseId;
        await tx.insert(expenseShares).values(sharedBy.map((memberId) => ({ expenseId: id, memberId })));
    });
}

async function openIdea(tripId: string, ideaId: string) {
    const [idea] = await db
        .select()
        .from(ideas)
        .where(and(eq(ideas.id, ideaId), eq(ideas.tripId, tripId)))
        .limit(1);
    if (!idea) throw new HTTPException(404, { message: "Idea not found" });
    if (idea.closed) throw new HTTPException(409, { message: "Voting on this is closed" });
    return idea;
}

export async function castVote(
    tripId: string,
    ideaId: string,
    memberId: string,
    optionId: string | null,
    on?: boolean,
): Promise<void> {
    const idea = await openIdea(tripId, ideaId);
    const mine = and(eq(ideaVotes.ideaId, ideaId), eq(ideaVotes.memberId, memberId));

    if (optionId === null) {
        await db.delete(ideaVotes).where(mine);
        return;
    }
    const [option] = await db
        .select({ id: ideaOptions.id })
        .from(ideaOptions)
        .where(and(eq(ideaOptions.id, optionId), eq(ideaOptions.ideaId, ideaId)))
        .limit(1);
    if (!option) throw new HTTPException(400, { message: "That is not one of the options" });

    await db.transaction(async (tx) => {
        if (!idea.multi) {
            await tx.delete(ideaVotes).where(mine);
            await tx.insert(ideaVotes).values({ ideaId, memberId, optionId });
            return;
        }
        const picked = and(mine, eq(ideaVotes.optionId, optionId));
        const [existing] = await tx.select({ optionId: ideaVotes.optionId }).from(ideaVotes).where(picked).limit(1);
        const want = on ?? !existing;
        if (want && !existing) await tx.insert(ideaVotes).values({ ideaId, memberId, optionId });
        if (!want && existing) await tx.delete(ideaVotes).where(picked);
    });
}

export async function addOption(tripId: string, ideaId: string, label: string): Promise<void> {
    await openIdea(tripId, ideaId);
    const existing = await db.select().from(ideaOptions).where(eq(ideaOptions.ideaId, ideaId));
    if (existing.some((option) => option.label.toLowerCase() === label.toLowerCase())) {
        throw new HTTPException(400, { message: "That option is already there" });
    }
    if (existing.length >= MAX_IDEA_OPTIONS) {
        throw new HTTPException(400, { message: `${MAX_IDEA_OPTIONS} options at most` });
    }
    const position = Math.max(-1, ...existing.map((option) => option.position)) + 1;
    await db.insert(ideaOptions).values({ ideaId, label, position });
}
