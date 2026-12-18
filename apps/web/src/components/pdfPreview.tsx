import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useEffect, useRef, useState } from "react";

GlobalWorkerOptions.workerSrc = workerUrl;

type State = { status: "loading" } | { status: "ready"; pages: number } | { status: "failed" };

export default function PdfPreview({ url, label }: { url: string; label: string }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [state, setState] = useState<State>({ status: "loading" });

    useEffect(() => {
        const loading = getDocument({ url, withCredentials: true });
        let cancelled = false;

        async function draw() {
            const pdf = await loading.promise;
            const page = await pdf.getPage(1);
            const target = canvas.current;
            if (cancelled || !target) return;

            const width = target.clientWidth || 320;
            const scale = (width / page.getViewport({ scale: 1 }).width) * Math.min(window.devicePixelRatio || 1, 2);
            const viewport = page.getViewport({ scale });
            target.width = viewport.width;
            target.height = viewport.height;
            await page.render({ canvas: target, viewport }).promise;
            if (!cancelled) setState({ status: "ready", pages: pdf.numPages });
        }

        draw().catch((error: unknown) => {
            if (cancelled) return;
            console.warn("Could not preview the PDF", error);
            setState({ status: "failed" });
        });

        return () => {
            cancelled = true;
            void loading.destroy();
        };
    }, [url]);

    if (state.status === "failed") return <p className="doc-preview-note">No preview for this PDF. Open it to read it.</p>;

    return (
        <>
            <a className="doc-preview" href={url} target="_blank" rel="noreferrer" aria-label={`Open ${label}`}>
                <canvas ref={canvas} />
            </a>
            {state.status === "ready" && state.pages > 1 && (
                <p className="doc-preview-note">Page 1 of {state.pages}. Open the PDF for the rest.</p>
            )}
        </>
    );
}
