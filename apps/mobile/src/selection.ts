import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useSyncExternalStore } from "react";

const KEY = "lovia-trip";
const listeners = new Set<() => void>();

let selected: string | null | undefined;

function publish(next: string | null): void {
    selected = next;
    listeners.forEach((listener) => listener());
}

void AsyncStorage.getItem(KEY)
    .catch(() => null)
    .then((stored) => {
        if (selected === undefined) publish(stored);
    });

export function selectTrip(id: string | null): void {
    publish(id);
    void (id ? AsyncStorage.setItem(KEY, id) : AsyncStorage.removeItem(KEY)).catch(() => undefined);
}

export function useSelectedTrip(): string | null | undefined {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => selected,
    );
}

export const TripIdContext = createContext<string | null>(null);

export function useTripId(): string {
    const id = useContext(TripIdContext);
    if (!id) throw new Error("This screen needs a selected trip.");
    return id;
}
