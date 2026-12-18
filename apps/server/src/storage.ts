export type FileStore = {
    save(tripId: string, documentId: string, bytes: Uint8Array): Promise<void>;
    open(tripId: string, documentId: string): ReadableStream<Uint8Array>;
    remove(tripId: string, documentId: string): Promise<void>;
    removeTrip(tripId: string): Promise<void>;
};

let store: FileStore | undefined;

export function configureFiles(next: FileStore): void {
    store = next;
}

export function files(): FileStore {
    if (!store) throw new Error("Call configureFiles(store) before handling documents.");
    return store;
}

export function sniffMime(bytes: Uint8Array): string | null {
    const starts = (...head: number[]) => head.every((byte, index) => bytes[index] === byte);
    if (starts(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
    if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
    if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
    if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
        return "image/webp";
    }
    return null;
}
