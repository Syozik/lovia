import { createReadStream } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { env } from "./env";
import type { FileStore } from "./storage";

const locate = (...parts: string[]) => join(env.uploadsDir, ...parts);

async function save(tripId: string, documentId: string, bytes: Uint8Array): Promise<void> {
    const path = locate(tripId, documentId);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
}

function open(tripId: string, documentId: string): ReadableStream<Uint8Array> {
    return Readable.toWeb(createReadStream(locate(tripId, documentId))) as ReadableStream<Uint8Array>;
}

async function remove(tripId: string, documentId: string): Promise<void> {
    await rm(locate(tripId, documentId), { force: true });
}

async function removeTrip(tripId: string): Promise<void> {
    await rm(locate(tripId), { recursive: true, force: true });
}

export const diskStore: FileStore = { save, open, remove, removeTrip };
