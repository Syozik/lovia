import type {
    Audience,
    BookingDraft,
    FriendExpense,
    FriendTrip,
    NewIdea,
    TripPatch,
    NewDocument,
    NewExpense,
    NewPlanItem,
    NewTodo,
    NewTrip,
    Trip,
    TripSummary,
} from "@lovia/domain";
import { api, apiError, fromJson } from "./client";

export async function fetchTrips(): Promise<TripSummary[]> {
    const response = await api().trips.$get();
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function fetchTrip(id: string): Promise<Trip> {
    const response = await api().trips[":id"].$get({ param: { id } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function addTrip(trip: NewTrip): Promise<Trip> {
    const response = await api().trips.$post({ json: trip });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function deleteTrip(id: string): Promise<void> {
    const response = await api().trips[":id"].$delete({ param: { id } });
    if (!response.ok) throw await apiError(response);
}

export async function addPlanItem(tripId: string, item: NewPlanItem): Promise<Trip> {
    const response = await api().trips[":id"].plan.$post({ param: { id: tripId }, json: item });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function deletePlanItem(tripId: string, itemId: string): Promise<Trip> {
    const response = await api().trips[":id"].plan[":itemId"].$delete({ param: { id: tripId, itemId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function addTodo(tripId: string, todo: NewTodo): Promise<Trip> {
    const response = await api().trips[":id"].todos.$post({ param: { id: tripId }, json: todo });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function setTodoDone(tripId: string, todoId: string, done: boolean): Promise<Trip> {
    const response = await api().trips[":id"].todos[":todoId"].$patch({ param: { id: tripId, todoId }, json: { done } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function deleteTodo(tripId: string, todoId: string): Promise<Trip> {
    const response = await api().trips[":id"].todos[":todoId"].$delete({ param: { id: tripId, todoId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export type DocumentUpload = Omit<NewDocument, "sharedWith"> & { sharedWith: Audience };

export async function addDocument(tripId: string, document: DocumentUpload): Promise<Trip> {
    const { id, sharedWith, ...rest } = document;
    const response = await api().trips[":id"].documents.$post({
        param: { id: tripId },
        form: { ...rest, ...(id ? { id } : {}), sharedWith: sharedWith === "all" ? "all" : sharedWith.join(",") },
    });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function deleteDocument(tripId: string, documentId: string): Promise<Trip> {
    const response = await api().trips[":id"].documents[":documentId"].$delete({ param: { id: tripId, documentId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function addExpense(tripId: string, expense: NewExpense): Promise<Trip> {
    const response = await api().trips[":id"].expenses.$post({ param: { id: tripId }, json: expense });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function deleteExpense(tripId: string, expenseId: string): Promise<Trip> {
    const response = await api().trips[":id"].expenses[":expenseId"].$delete({ param: { id: tripId, expenseId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function shareDocument(tripId: string, documentId: string, sharedWith: Audience): Promise<Trip> {
    const response = await api().trips[":id"].documents[":documentId"].$patch({
        param: { id: tripId, documentId },
        json: { sharedWith },
    });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function createMemberLink(tripId: string, memberId: string): Promise<Trip> {
    const response = await api().trips[":id"].members[":memberId"].link.$post({ param: { id: tripId, memberId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function removeMemberLink(tripId: string, memberId: string): Promise<Trip> {
    const response = await api().trips[":id"].members[":memberId"].link.$delete({ param: { id: tripId, memberId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function fetchFriendTrip(token: string): Promise<FriendTrip> {
    const response = await api().shared[":token"].$get({ param: { token } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function joinTrip(token: string, as: { memberId?: string; name?: string }): Promise<string> {
    const response = await api().join[":token"].$post({ param: { token }, json: as });
    if (!response.ok) throw await apiError(response);
    return (await response.json()).tripId;
}

export async function leaveTrip(tripId: string): Promise<void> {
    const response = await api().trips[":id"].leave.$post({ param: { id: tripId } });
    if (!response.ok) throw await apiError(response);
}

export async function setTripLink(tripId: string, on: boolean): Promise<Trip> {
    const link = api().trips[":id"].link;
    const response = on ? await link.$post({ param: { id: tripId } }) : await link.$delete({ param: { id: tripId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function addMember(tripId: string, name: string): Promise<Trip> {
    const response = await api().trips[":id"].members.$post({ param: { id: tripId }, json: { name } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function updateTrip(tripId: string, patch: TripPatch): Promise<Trip> {
    const response = await api().trips[":id"].$patch({ param: { id: tripId }, json: patch });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function updatePlanItem(tripId: string, itemId: string, item: NewPlanItem): Promise<Trip> {
    const response = await api().trips[":id"].plan[":itemId"].$put({ param: { id: tripId, itemId }, json: item });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export type TodoPatch = { name?: string; due?: string | null; ownerId?: string | null };

export async function updateTodo(tripId: string, todoId: string, patch: TodoPatch): Promise<Trip> {
    const response = await api().trips[":id"].todos[":todoId"].$patch({ param: { id: tripId, todoId }, json: patch });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function updateExpense(tripId: string, expenseId: string, expense: NewExpense): Promise<Trip> {
    const response = await api().trips[":id"].expenses[":expenseId"].$put({
        param: { id: tripId, expenseId },
        json: expense,
    });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function renameMember(tripId: string, memberId: string, name: string): Promise<Trip> {
    const response = await api().trips[":id"].members[":memberId"].$patch({ param: { id: tripId, memberId }, json: { name } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function removeMember(tripId: string, memberId: string): Promise<Trip> {
    const response = await api().trips[":id"].members[":memberId"].$delete({ param: { id: tripId, memberId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function unlinkMember(tripId: string, memberId: string): Promise<Trip> {
    const response = await api().trips[":id"].members[":memberId"].account.$delete({ param: { id: tripId, memberId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function addIdea(tripId: string, idea: NewIdea): Promise<Trip> {
    const response = await api().trips[":id"].ideas.$post({ param: { id: tripId }, json: idea });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function closeIdea(tripId: string, ideaId: string, closed: boolean): Promise<Trip> {
    const response = await api().trips[":id"].ideas[":ideaId"].$patch({ param: { id: tripId, ideaId }, json: { closed } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function deleteIdea(tripId: string, ideaId: string): Promise<Trip> {
    const response = await api().trips[":id"].ideas[":ideaId"].$delete({ param: { id: tripId, ideaId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function addIdeaOption(tripId: string, ideaId: string, label: string): Promise<Trip> {
    const response = await api().trips[":id"].ideas[":ideaId"].options.$post({ param: { id: tripId, ideaId }, json: { label } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function voteIdea(tripId: string, ideaId: string, optionId: string | null, on?: boolean): Promise<Trip> {
    const response = await api().trips[":id"].ideas[":ideaId"].vote.$post({
        param: { id: tripId, ideaId },
        json: { optionId, ...(on === undefined ? {} : { on }) },
    });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function readBooking(tripId: string, file: File): Promise<BookingDraft> {
    const response = await api().trips[":id"].bookings.read.$post({ param: { id: tripId }, form: { file } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function addFriendExpense(token: string, expense: FriendExpense): Promise<FriendTrip> {
    const response = await api().shared[":token"].expenses.$post({ param: { token }, json: expense });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function removeFriendExpense(token: string, expenseId: string): Promise<FriendTrip> {
    const response = await api().shared[":token"].expenses[":expenseId"].$delete({ param: { token, expenseId } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function addFriendOption(token: string, ideaId: string, label: string): Promise<FriendTrip> {
    const response = await api().shared[":token"].ideas[":ideaId"].options.$post({ param: { token, ideaId }, json: { label } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function voteAsFriend(token: string, ideaId: string, optionId: string | null, on?: boolean): Promise<FriendTrip> {
    const response = await api().shared[":token"].ideas[":ideaId"].vote.$post({
        param: { token, ideaId },
        json: { optionId, ...(on === undefined ? {} : { on }) },
    });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}
