import { documentUrl, requestHeaders } from "@lovia/api";
import type { SharedDocument } from "@lovia/domain";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

const EXTENSIONS: Record<string, string> = {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};

type Stored = Pick<SharedDocument, "id" | "mime" | "name">;

function folder(tripId: string): Directory {
    return new Directory(Paths.document, "trip-docs", tripId);
}

export function localFile(tripId: string, document: Pick<Stored, "id" | "mime">): File {
    return new File(folder(tripId), `${document.id}.${EXTENSIONS[document.mime] ?? "bin"}`);
}

export function isOnPhone(tripId: string, document: Pick<Stored, "id" | "mime">): boolean {
    try {
        return localFile(tripId, document).exists;
    } catch {
        return false;
    }
}

export async function fetchDocument(tripId: string, document: Stored): Promise<File> {
    const file = localFile(tripId, document);
    if (file.exists) return file;
    folder(tripId).create({ intermediates: true, idempotent: true });
    try {
        return await File.downloadFileAsync(documentUrl(tripId, document.id), file, {
            headers: await requestHeaders(),
            idempotent: true,
        });
    } catch (error) {
        if (file.exists) file.delete();
        throw error;
    }
}

export function keepCopy(tripId: string, document: Pick<Stored, "id" | "mime">, sourceUri: string): void {
    try {
        const target = localFile(tripId, document);
        if (target.exists) return;
        folder(tripId).create({ intermediates: true, idempotent: true });
        new File(sourceUri).copy(target);
    } catch {
        return;
    }
}

export async function openDocument(file: File, document: Stored): Promise<void> {
    if (await File.canPreview(file, { mimeType: document.mime })) {
        await File.preview(file, { title: document.name, mimeType: document.mime });
        return;
    }
    await Sharing.shareAsync(file.uri, { mimeType: document.mime, dialogTitle: document.name });
}

export async function shareDocument(file: File, document: Stored): Promise<void> {
    await Sharing.shareAsync(file.uri, { mimeType: document.mime, dialogTitle: document.name });
}

export function forgetDocument(tripId: string, document: Pick<Stored, "id" | "mime">): void {
    try {
        const file = localFile(tripId, document);
        if (file.exists) file.delete();
    } catch {
        return;
    }
}

export function forgetTrip(tripId: string): void {
    try {
        const directory = folder(tripId);
        if (directory.exists) directory.delete();
    } catch {
        return;
    }
}
