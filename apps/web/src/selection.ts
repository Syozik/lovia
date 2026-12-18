import { useSyncExternalStore } from "react";

const KEY = "lovia-trip";
const listeners = new Set<() => void>();

function read(): string | null {
    try {
        return localStorage.getItem(KEY);
    } catch {
        return null;
    }
}

let selected = read();

export function selectTrip(id: string | null): void {
    selected = id;
    try {
        if (id) localStorage.setItem(KEY, id);
        else localStorage.removeItem(KEY);
    } catch (error) {
        console.warn("Could not remember the trip", error);
    }
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function useSelectedTrip(): string | null {
    return useSyncExternalStore(subscribe, () => selected);
}
