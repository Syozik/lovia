import type {
    Audience,
    FriendExpense,
    FriendTrip,
    NewExpense,
    NewIdea,
    NewPlanItem,
    NewTodo,
    NewTrip,
    Trip,
    TripPatch,
} from "@lovia/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { newId } from "./ids";
import {
    addDocument,
    addExpense,
    addFriendExpense,
    addIdea,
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

function store(client: QueryClient, trip: Trip): void {
    client.setQueryData(tripKey(trip.id), trip);
    void client.invalidateQueries({ queryKey: TRIPS });
}

export function useTrips() {
    return useQuery({ queryKey: TRIPS, queryFn: fetchTrips });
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
        mutationFn: (item: NewPlanItem) => addPlanItem(tripId, { id: newId(), ...item }),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useDeletePlanItem(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (itemId: string) => deletePlanItem(tripId, itemId),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useAddTodo(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (todo: NewTodo) => addTodo(tripId, { id: newId(), ...todo }),
        onSuccess: (trip) => store(client, trip),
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
        onSuccess: (trip) => store(client, trip),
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
        onSuccess: (trip) => store(client, trip),
    });
}

export function useAddExpense(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (expense: NewExpense) => addExpense(tripId, { id: newId(), ...expense }),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useDeleteExpense(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (expenseId: string) => deleteExpense(tripId, expenseId),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useShareDocument(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ documentId, sharedWith }: { documentId: string; sharedWith: Audience }) =>
            shareDocument(tripId, documentId, sharedWith),
        onSuccess: (trip) => store(client, trip),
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
        onSuccess: (trip) => store(client, trip),
    });
}

export function useUpdateTodo(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ id, ...patch }: TodoPatch & { id: string }) => updateTodo(tripId, id, patch),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useUpdateExpense(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ id, ...expense }: NewExpense & { id: string }) => updateExpense(tripId, id, expense),
        onSuccess: (trip) => store(client, trip),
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

export function useAddIdea(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (idea: NewIdea) => addIdea(tripId, { id: newId(), ...idea }),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useCloseIdea(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ ideaId, closed }: { ideaId: string; closed: boolean }) => closeIdea(tripId, ideaId, closed),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useDeleteIdea(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (ideaId: string) => deleteIdea(tripId, ideaId),
        onSuccess: (trip) => store(client, trip),
    });
}

export function useVote(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({ ideaId, optionId }: { ideaId: string; optionId: string | null }) =>
            voteIdea(tripId, ideaId, optionId),
        onSuccess: (trip) => store(client, trip),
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
        mutationFn: ({ ideaId, optionId }: { ideaId: string; optionId: string | null }) =>
            voteAsFriend(token, ideaId, optionId),
        onSuccess: friendStore(client, token),
    });
}
