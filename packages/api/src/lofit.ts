import type { LofitStatus, Trip } from "@lovia/domain";
import { api, apiError, fromJson } from "./client";

export async function fetchLofit(): Promise<LofitStatus> {
    const response = await api().lofit.$get();
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}

export async function lofitConnectUrl(): Promise<string> {
    const response = await api().lofit.connect.$post();
    if (!response.ok) throw await apiError(response);
    return (await response.json()).url;
}

export async function setLofitAccount(accountId: string): Promise<void> {
    const response = await api().lofit.account.$put({ json: { accountId } });
    if (!response.ok) throw await apiError(response);
}

export async function disconnectLofit(): Promise<void> {
    const response = await api().lofit.$delete();
    if (!response.ok) throw await apiError(response);
}

export async function setTripLofit(tripId: string, on: boolean): Promise<Trip> {
    const response = await api().trips[":id"].lofit.$post({ param: { id: tripId }, json: { on } });
    if (!response.ok) throw await apiError(response);
    return fromJson(await response.json());
}
