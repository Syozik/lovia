import type { Trip } from "@lovia/domain";

export type Storage = {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
};

const KEY = "lovia-guest-trips";

export function createLocalTrips(storage: Storage) {
    async function load(): Promise<Trip[]> {
        const stored = await storage.getItem(KEY);
        return stored ? (JSON.parse(stored) as Trip[]) : [];
    }

    async function save(trips: Trip[]): Promise<void> {
        await storage.setItem(KEY, JSON.stringify(trips));
    }

    return {
        load,
        async put(trip: Trip): Promise<void> {
            const trips = await load();
            await save([...trips.filter((existing) => existing.id !== trip.id), trip]);
        },
        async remove(id: string): Promise<void> {
            await save((await load()).filter((trip) => trip.id !== id));
        },
    };
}
