import type { Expense, Idea, Member, PlanItem, SharedDocument, Todo, Trip, TripDocument } from "@lovia/domain";
import { isoDay } from "@lovia/domain";
import type { documents, expenses, ideaOptions, ideaVotes, ideas, planItems, todos, tripMembers, trips } from "./schema";

type TripRow = typeof trips.$inferSelect;
type MemberRow = typeof tripMembers.$inferSelect;
type PlanRow = typeof planItems.$inferSelect;
type TodoRow = typeof todos.$inferSelect;
type DocumentRow = typeof documents.$inferSelect;
type ExpenseRow = typeof expenses.$inferSelect;

export type TripParts = {
    members: MemberRow[];
    plan: PlanRow[];
    todos: TodoRow[];
    documents: DocumentRow[];
    expenses: ExpenseRow[];
    shares: { expenseId: string; memberId: string }[];
    documentShares: { documentId: string; memberId: string }[];
    ideas: (typeof ideas.$inferSelect)[];
    ideaOptions: (typeof ideaOptions.$inferSelect)[];
    ideaVotes: (typeof ideaVotes.$inferSelect)[];
};

export function toMember(row: MemberRow, viewer: MemberRow): Member {
    return {
        id: row.id,
        name: row.name,
        isOwner: row.isOwner,
        isMe: row.id === viewer.id,
        joined: row.userId !== null,
        link: viewer.isOwner ? row.linkToken : null,
    };
}

export function canSee(document: DocumentRow, sharedWith: readonly string[], viewer: MemberRow): boolean {
    if (document.addedBy === viewer.id || document.sharedWithAll || sharedWith.includes(viewer.id)) return true;
    return document.addedBy === null && viewer.isOwner;
}

export function toPlanItem(row: PlanRow): PlanItem {
    return {
        id: row.id,
        day: row.day,
        time: row.time,
        name: row.name,
        note: row.note,
        fixed: row.fixed,
        documentId: row.documentId,
    };
}

export function toTodo(row: TodoRow): Todo {
    return { id: row.id, name: row.name, due: row.due, ownerId: row.ownerId, shared: row.shared, done: row.done };
}

export function toSharedDocument(row: DocumentRow): SharedDocument {
    return { id: row.id, name: row.name, kind: row.kind, mime: row.mime, size: row.size, addedOn: isoDay(row.createdAt) };
}

export function toDocument(row: DocumentRow, sharedWith: string[], viewer: MemberRow): TripDocument {
    return {
        ...toSharedDocument(row),
        sharedWith: row.sharedWithAll ? "all" : sharedWith,
        mine: row.addedBy === viewer.id || viewer.isOwner,
    };
}

export function toExpense(row: ExpenseRow, sharedBy: string[]): Expense {
    return {
        id: row.id,
        kind: row.kind,
        name: row.name,
        amount: row.amount,
        day: row.day,
        paidBy: row.paidBy,
        sharedBy,
        addedBy: row.addedBy,
    };
}

export function toIdeas(parts: Pick<TripParts, "ideas" | "ideaOptions" | "ideaVotes">): Idea[] {
    return parts.ideas.map((idea) => ({
        id: idea.id,
        title: idea.title,
        note: idea.note,
        closed: idea.closed,
        multi: idea.multi,
        options: parts.ideaOptions
            .filter((option) => option.ideaId === idea.id)
            .sort((a, b) => a.position - b.position)
            .map((option) => ({
                id: option.id,
                label: option.label,
                votes: parts.ideaVotes.filter((vote) => vote.optionId === option.id).map((vote) => vote.memberId),
            })),
    }));
}

export function toExpenses(parts: Pick<TripParts, "expenses" | "shares">): Expense[] {
    return parts.expenses.map((expense) =>
        toExpense(
            expense,
            parts.shares.filter((share) => share.expenseId === expense.id).map((share) => share.memberId),
        ),
    );
}

export function toTrip(row: TripRow, parts: TripParts, viewerId?: string): Trip {
    const viewer =
        parts.members.find((member) => member.id === viewerId) ?? parts.members.find((member) => member.isOwner);
    if (!viewer) throw new Error("A trip has no owner.");
    const sharesOf = (documentId: string) =>
        parts.documentShares.filter((share) => share.documentId === documentId).map((share) => share.memberId);

    return {
        id: row.id,
        name: row.name,
        startsOn: row.startsOn,
        endsOn: row.endsOn,
        budget: row.budget,
        archived: row.archivedAt !== null,
        role: viewer.isOwner ? "owner" : "member",
        link: viewer.isOwner ? row.linkToken : null,
        stay: row.stay,
        ideas: toIdeas(parts),
        lofit:
            viewer.isOwner && row.lofitSync
                ? { syncedAt: row.lofitSyncedAt?.toISOString() ?? null, error: row.lofitError }
                : null,
        members: parts.members.map((member) => toMember(member, viewer)),
        plan: parts.plan.map(toPlanItem),
        todos: parts.todos.map(toTodo),
        documents: parts.documents
            .filter((document) => canSee(document, sharesOf(document.id), viewer))
            .map((document) => toDocument(document, sharesOf(document.id), viewer)),
        expenses: toExpenses(parts),
    };
}
