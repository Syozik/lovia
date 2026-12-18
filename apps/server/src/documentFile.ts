import type { documents } from "./db/schema";
import { files } from "./storage";

const EXTENSIONS: Record<string, string> = {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};

export function documentFile(document: typeof documents.$inferSelect, download: boolean, cache: string): Response {
    const filename = encodeURIComponent(`${document.name}.${EXTENSIONS[document.mime] ?? "bin"}`);

    return new Response(files().open(document.tripId, document.id), {
        headers: {
            "Content-Type": document.mime,
            "Content-Length": String(document.size),
            "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${filename}`,
            "Cache-Control": cache,
            "X-Content-Type-Options": "nosniff",
        },
    });
}
