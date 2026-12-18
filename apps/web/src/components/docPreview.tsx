import type { SharedDocument } from "@lovia/domain";
import { isImage } from "@lovia/view";
import { lazy, Suspense } from "react";

const PdfPreview = lazy(() => import("./pdfPreview"));

export function DocPreview({ url, document }: { url: string; document: SharedDocument }) {
    if (isImage(document)) {
        return (
            <a className="doc-preview" href={url} target="_blank" rel="noreferrer">
                <img src={url} alt={document.name} />
            </a>
        );
    }
    return (
        <Suspense fallback={<div className="doc-preview doc-preview-wait" />}>
            <PdfPreview url={url} label={document.name} />
        </Suspense>
    );
}
