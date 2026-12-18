import type {
    Audience,
    Expense,
    FriendExpense,
    FriendTrip,
    Idea,
    NewExpense,
    NewIdea,
    NewPlanItem,
    NewTodo,
    NewTrip,
    PlanItem,
    Trip,
    TripPatch,
} from "@lovia/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { newId } from "./ids";
import {
    addDocument,
    addExpense,
    addFriendExpense,
    addFriendOption,
    addIdea,
    addIdeaOption,
    addMember,
    addPlanItem,
    addTodo,
    addTrip,
    closeIdea,
    createMemberLink,
    deleteDocument,
    deleteExpense,
    deleteIdea,
    deletePlanItem,
    deleteTodo,
    deleteTrip,
    fetchFriendTrip,
    fetchTrip,
    fetchTrips,
    joinTrip,
    leaveTrip,
    readBooking,
    removeFriendExpense,
    removeMember,
    removeMemberLink,
    renameMember,
    setTodoDone,
    setTripLink,
    shareDocument,
    unlinkMember,
    updateExpense,
    updatePlanItem,
    updateTodo,
    updateTrip,
    voteAsFriend,
    voteIdea,
} from "./trips";
import type { TodoPatch } from "./trips";
import type { DocumentUpload } from "./trips";

const TRIPS = ["trips"] as const;
const tripKey = (id: string) => ["trip", id] as const;

export type VoteChange = { ideaId: string; optionId: string | null; on?: boolean };

function withVote(ideas: Idea[], memberId: string, { ideaId, optionId, on }: VoteChange): Idea[] {
    return ideas.map((idea) => {
        if (idea.id !== ideaId) return idea;
        return {
            ...idea,
            options: idea.options.map((option) => {
                const others = option.votes.filter((voter) => voter !== memberId);
                const had = others.length !== option.votes.length;
                if (optionId === null) return { ...option, votes: others };
                if (option.id !== optionId) return idea.multi ? option : { ...option, votes: others };
                const want = idea.multi ? (on ?? !had) : true;
                return { ...option, votes: want ? [...others, memberId] : others };
            }),
        };
    });
}

const ids = new WeakMap<object, string>();

function idFor(item: object): string {
    let id = ids.get(item);
    if (!id) {
        id = newId();
        ids.set(item, id);
    }
    return id;
}

function byDayAndTime(a: PlanItem, b: PlanItem): number {
    if (a.day !== b.day) return a.day < b.day ? -1 : 1;
    if (a.time === b.time) return 0;
    if (a.time === null) return 1;
    if (b.time === null) return -1;
    return a.time < b.time ? -1 : 1;
}

function newestDayFirst(a: Expense, b: Expense): number {
    return a.day === b.day ? 0 : a.day < b.day ? 1 : -1;
}

function planItemFrom(id: string, item: NewPlanItem): PlanItem {
    return {
        id,
        day: item.day,
        time: item.time ?? null,
        name: item.name.trim(),
        note: (item.note ?? "").trim(),
        fixed: item.fixed ?? false,
        documentId: item.documentId ?? null,
    };
}

function expenseFrom(id: string, expense: NewExpense, addedBy: string | null): Expense {
    return {
        id,
        kind: expense.kind ?? "expense",
        name: expense.name.trim(),
        amount: expense.amount,
        day: expense.day,
        paidBy: expense.paidBy,
        sharedBy: expense.sharedBy,
        addedBy,
    };
}

function instantly<Change>(client: QueryClient, tripId: string, apply: (trip: Trip, change: Change) => Trip) {
    const mutationKey = ["trip-change", tripId];
    return {
        mutationKey,
        onMutate: async (change: Change) => {
            await client.cancelQueries({ queryKey: tripKey(tripId) });
            const before = client.getQueryData<Trip>(tripKey(tripId));
            if (before) client.setQueryData<Trip>(tripKey(tripId), apply(before, change));
            return { before };
        },
        onError: (_error: Error, _change: Change, context: { before: Trip | undefined } | undefined) => {
            if (context?.before) client.setQueryData(tripKey(tripId), context.before);
            void client.invalidateQueries({ queryKey: tripKey(tripId) });
        },
        onSuccess: (trip: Trip) => {
            if (client.isMutating({ mutationKey }) <= 1) store(client, trip);
        },
    };
}

const lofitChecks = new Map<string, ReturnType<typeof setTimeout>>();

function store(client: QueryClient, trip: Trip): void {
    client.setQueryData(tripKey(trip.id), trip);
    if (trip.lofit) {
        clearTimeout(lofitChecks.get(trip.id));
        lofitChecks.set(
            trip.id,
            setTimeout(() => void client.invalidateQueries({ queryKey: tripKey(trip.id) }), 4000),
        );
    }
    void client.invalidateQueries({ queryKey: TRIPS });
}

export function useTrips() {
    return useQuery({ queryKey: TRIPS, queryFn: fetchTrips });
}

export function useWarmTrips(limit = 6): void {
    const client = useQueryClient();
    const { data: trips } = useTrips();
    useEffect(() => {
        const today = new Date().toISOString().slice(0, 10);
        (trips ?? [])
            .filter((trip) => !trip.archived && trip.endsOn >= today)
            .slice(0, limit)
            .forEach((trip) => {
                void client.prefetchQuery({ queryKey: tripKey(trip.id), queryFn: () => fetchTrip(trip.id), staleTime: 60_000 });
            });
    }, [client, trips, limit]);
}

export function useTrip(id: string | null) {
    return useQuery({
        queryKey: tripKey(id ?? ""),
        queryFn: () => fetchTrip(id ?? ""),
        enabled: id !== null,
    });
}

export function useAddTrip() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (trip: NewTrip) => addTrip({ id: newId(), ...trip }),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useDeleteTrip() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: deleteTrip,
        onSuccess: (_, id) => {
            client.removeQueries({ queryKey: tripKey(id) });
            void client.invalidateQueries({ queryKey: TRIPS });
        },
    });
}

export function useAddPlanItem(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (item: NewPlanItem) => addPlanItem(tripId, { id: idFor(item), ...item }),
        ...instantly(client, tripId, (trip, item: NewPlanItem) => ({
            ...trip,
            plan: [...trip.plan, planItemFrom(idFor(item), item)].sort(byDayAndTime),
        })),
    });
}

export function useDeletePlanItem(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (itemId: string) => deletePlanItem(tripId, itemId),
        ...instantly(client, tripId, (trip, itemId: string) => ({
            ...trip,
            plan: trip.plan.filter((item) => item.id !== itemId),
        })),
    });
}

export function useAddTodo(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (todo: NewTodo) => addTodo(tripId, { id: idFor(todo), ...todo }),
        ...instantly(client, tripId, (trip, todo: NewTodo) => ({
            ...trip,
            todos: [
                ...trip.todos,
                {
                    id: idFor(todo),
                    name: todo.name.trim(),
                    due: todo.due ?? null,
                    ownerId: todo.ownerId ?? null,
                    shared: todo.shared ?? true,
                    done: false,
                },
            ],
        })),
    });
}

export function useToggleTodo(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ todoId, done }: { todoId: string; done: boolean }) => setTodoDone(tripId, todoId, done),
        onMutate: async ({ todoId, done }) => {
            await client.cancelQueries({ queryKey: tripKey(tripId) });
            const before = client.getQueryData<Trip>(tripKey(tripId));
            if (before) {
                client.setQueryData<Trip>(tripKey(tripId), {
                    ...before,
                    todos: before.todos.map((todo) => (todo.id === todoId ? { ...todo, done } : todo)),
                });
            }
            return { before };
        },
        onError: (_error, _change, context) => {
            if (context?.before) client.setQueryData(tripKey(tripId), context.before);
        },
        onSuccess: (trip) => store(client, trip),
    });
}

export function useDeleteTodo(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (todoId: string) => deleteTodo(tripId, todoId),
        ...instantly(client, tripId, (trip, todoId: string) => ({
            ...trip,
            todos: trip.todos.filter((todo) => todo.id !== todoId),
        })),
    });
}

export function useAddDocument(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (document: DocumentUpload) => addDocument(tripId, { id: newId(), ...document }),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useDeleteDocument(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (documentId: string) => deleteDocument(tripId, documentId),
        ...instantly(client, tripId, (trip, documentId: string) => ({
            ...trip,
            documents: trip.documents.filter((document) => document.id !== documentId),
            plan: trip.plan.map((item) => (item.documentId === documentId ? { ...item, documentId: null } : item)),
        })),
    });
}

export function useAddExpense(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (expense: NewExpense) => addExpense(tripId, { id: idFor(expense), ...expense }),
        ...instantly(client, tripId, (trip, expense: NewExpense) => {
            const addedBy = trip.role === "owner" ? null : (trip.members.find((member) => member.isMe)?.id ?? null);
            return {
                ...trip,
                expenses: [expenseFrom(idFor(expense), expense, addedBy), ...trip.expenses].sort(newestDayFirst),
            };
        }),
    });
}

export function useDeleteExpense(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (expenseId: string) => deleteExpense(tripId, expenseId),
        ...instantly(client, tripId, (trip, expenseId: string) => ({
            ...trip,
            expenses: trip.expenses.filter((expense) => expense.id !== expenseId),
        })),
    });
}

export function useShareDocument(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationKey: ["share", tripId],
        mutationFn: ({ documentId, sharedWith }: { documentId: string; sharedWith: Audience }) =>
            shareDocument(tripId, documentId, sharedWith),
        onMutate: async ({ documentId, sharedWith }) => {
            await client.cancelQueries({ queryKey: tripKey(tripId) });
            const before = client.getQueryData<Trip>(tripKey(tripId));
            if (before) {
                client.setQueryData<Trip>(tripKey(tripId), {
                    ...before,
                    documents: before.documents.map((document) =>
                        document.id === documentId ? { ...document, sharedWith } : document,
                    ),
                });
            }
            return { before };
        },
        onError: (_error, _change, context) => {
            if (context?.before) client.setQueryData(tripKey(tripId), context.before);
        },
        onSuccess: (trip) => {
            if (client.isMutating({ mutationKey: ["share", tripId] }) <= 1) store(client, trip);
        },
    });
}

export function useMemberLink(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ memberId, on }: { memberId: string | null; on: boolean }) => {
            if (memberId === null) return setTripLink(tripId, on);
            return on ? createMemberLink(tripId, memberId) : removeMemberLink(tripId, memberId);
        },
        onSuccess: (trip) => store(client, trip),
    });
}

export function useFriendTrip(token: string) {
    return useQuery({ queryKey: ["friend", token], queryFn: () => fetchFriendTrip(token), retry: false });
}

export function useJoinTrip(token: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (as: { memberId?: string; name?: string }) => joinTrip(token, as),
        onSuccess: () => {
            void client.invalidateQueries({ queryKey: TRIPS });
            void client.invalidateQueries({ queryKey: ["friend", token] });
        },
    });
}

export function useLeaveTrip() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: leaveTrip,
        onSuccess: (_, id) => {
            client.removeQueries({ queryKey: tripKey(id) });
            void client.invalidateQueries({ queryKey: TRIPS });
        },
    });
}

export function useAddMember(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (name: string) => addMember(tripId, name),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useUpdateTrip(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (patch: TripPatch) => updateTrip(tripId, patch),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useArchiveTrip(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (archived: boolean) => updateTrip(tripId, { archived }),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useUpdatePlanItem(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ id, ...item }: NewPlanItem & { id: string }) => updatePlanItem(tripId, id, item),
        ...instantly(client, tripId, (trip, { id, ...item }: NewPlanItem & { id: string }) => ({
            ...trip,
            plan: trip.plan.map((entry) => (entry.id === id ? planItemFrom(id, item) : entry)).sort(byDayAndTime),
        })),
    });
}

export function useUpdateTodo(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ id, ...patch }: TodoPatch & { id: string }) => updateTodo(tripId, id, patch),
        ...instantly(client, tripId, (trip, { id, ...patch }: TodoPatch & { id: string }) => ({
            ...trip,
            todos: trip.todos.map((todo) => (todo.id === id ? { ...todo, ...patch } : todo)),
        })),
    });
}

export function useUpdateExpense(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ id, ...expense }: NewExpense & { id: string }) => updateExpense(tripId, id, expense),
        ...instantly(client, tripId, (trip, { id, ...expense }: NewExpense & { id: string }) => ({
            ...trip,
            expenses: trip.expenses
                .map((entry) => (entry.id === id ? expenseFrom(id, expense, entry.addedBy) : entry))
                .sort(newestDayFirst),
        })),
    });
}

export function useRenameMember(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ memberId, name }: { memberId: string; name: string }) => renameMember(tripId, memberId, name),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useRemoveMember(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (memberId: string) => removeMember(tripId, memberId),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useUnlinkMember(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (memberId: string) => unlinkMember(tripId, memberId),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useAddIdea(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (idea: NewIdea) => addIdea(tripId, { id: newId(), ...idea }),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useAddOption(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ ideaId, label }: { ideaId: string; label: string }) => addIdeaOption(tripId, ideaId, label),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useFriendOption(token: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ ideaId, label }: { ideaId: string; label: string }) => addFriendOption(token, ideaId, label),
        onSuccess: friendStore(client, token),
    });
}

export function useCloseIdea(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ ideaId, closed }: { ideaId: string; closed: boolean }) => closeIdea(tripId, ideaId, closed),
        ...instantly(client, tripId, (trip, { ideaId, closed }: { ideaId: string; closed: boolean }) => ({
            ...trip,
            ideas: trip.ideas.map((idea) => (idea.id === ideaId ? { ...idea, closed } : idea)),
        })),
    });
}

export function useDeleteIdea(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (ideaId: string) => deleteIdea(tripId, ideaId),
        ...instantly(client, tripId, (trip, ideaId: string) => ({
            ...trip,
            ideas: trip.ideas.filter((idea) => idea.id !== ideaId),
        })),
    });
}

export function useVote(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationKey: ["vote", tripId],
        mutationFn: ({ ideaId, optionId, on }: VoteChange) => voteIdea(tripId, ideaId, optionId, on),
        onMutate: async (change) => {
            await client.cancelQueries({ queryKey: tripKey(tripId) });
            const before = client.getQueryData<Trip>(tripKey(tripId));
            const me = before?.members.find((member) => member.isMe)?.id;
            if (before && me) {
                client.setQueryData<Trip>(tripKey(tripId), { ...before, ideas: withVote(before.ideas, me, change) });
            }
            return { before };
        },
        onError: (_error, _change, context) => {
            if (context?.before) client.setQueryData(tripKey(tripId), context.before);
        },
        onSuccess: (trip) => {
            if (client.isMutating({ mutationKey: ["vote", tripId] }) <= 1) store(client, trip);
        },
    });
}

export function useReadBooking(tripId: string) {
    return useMutation({ mutationFn: (file: File) => readBooking(tripId, file) });
}

function friendStore(client: QueryClient, token: string) {
    return (trip: FriendTrip) => client.setQueryData(["friend", token], trip);
}

export function useFriendExpense(token: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (expense: FriendExpense) => addFriendExpense(token, expense),
        onSuccess: friendStore(client, token),
    });
}

export function useRemoveFriendExpense(token: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (expenseId: string) => removeFriendExpense(token, expenseId),
        onSuccess: friendStore(client, token),
    });
}

export function useFriendVote(token: string) {
    const client = useQueryClient();
    return useMutation({
        mutationKey: ["friend-vote", token],
        mutationFn: ({ ideaId, optionId, on }: VoteChange) => voteAsFriend(token, ideaId, optionId, on),
        onMutate: async (change) => {
            await client.cancelQueries({ queryKey: ["friend", token] });
            const before = client.getQueryData<FriendTrip>(["friend", token]);
            if (before?.youId) {
                client.setQueryData<FriendTrip>(["friend", token], {
                    ...before,
                    ideas: withVote(before.ideas, before.youId, change),
                });
            }
            return { before };
        },
        onError: (_error, _change, context) => {
            if (context?.before) client.setQueryData(["friend", token], context.before);
        },
        onSuccess: (trip) => {
            if (client.isMutating({ mutationKey: ["friend-vote", token] }) <= 1) friendStore(client, token)(trip);
        },
    });
}
