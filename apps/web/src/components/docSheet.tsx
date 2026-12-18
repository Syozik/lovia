import { documentUrl, useDeleteDocument, useShareDocument } from "@lovia/api";
import type { Trip, TripDocument } from "@lovia/domain";
import { documentNote } from "@lovia/view";
import { Download, ExternalLink, Trash2 } from "lucide-react";
import { useState } from "react";
import { friendly } from "../navigation";
import { AudiencePicker } from "./audiencePicker";
import { DocPreview } from "./docPreview";
import { Sheet } from "./sheet";

type Props = { trip: Trip; document: TripDocument; onClose: () => void };

export function DocSheet({ trip, document, onClose }: Props) {
    const tripId = trip.id;
    const members = trip.members;
    const remove = useDeleteDocument(tripId);
    const share = useShareDocument(tripId);
    const [confirming, setConfirming] = useState(false);
    const url = documentUrl(tripId, document.id);

    return (
        <Sheet label={document.name} onClose={onClose}>
            <div>
                <h4 className="sheet-title">{document.name}</h4>
                <span className="row-note">{documentNote(document)}</span>
            </div>

            <DocPreview url={url} document={document} />

            {document.mine && members.length > 1 && (
                <AudiencePicker
                    name="doc-audience"
                    members={members}
                    groupLink={trip.link !== null}
                    value={share.isPending && share.variables ? share.variables.sharedWith : document.sharedWith}
                    onChange={(sharedWith) => share.mutate({ documentId: document.id, sharedWith })}
                />
            )}
            {share.error && <span className="form-error">{friendly(share.error)}</span>}

            {confirming ? (
                <div className="actions">
                    <button className="btn btn-secondary" onClick={() => setConfirming(false)}>
                        Keep it
                    </button>
                    <button
                        className="btn btn-danger"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(document.id, { onSuccess: onClose })}
                    >
                        {remove.isPending ? "Deleting…" : "Delete for good"}
                    </button>
                </div>
            ) : (
                <div className="actions">
                    <a className="btn btn-primary" href={url} target="_blank" rel="noreferrer">
                        <ExternalLink size={16} strokeWidth={1.5} aria-hidden />
                        Open
                    </a>
                    <a className="btn btn-secondary" href={documentUrl(tripId, document.id, true)}>
                        <Download size={16} strokeWidth={1.5} aria-hidden />
                        Download
                    </a>
                    {document.mine && (
                        <button
                            className="btn btn-secondary btn-icon actions-fixed"
                            aria-label="Delete"
                            title="Delete"
                            onClick={() => setConfirming(true)}
                        >
                            <Trash2 size={16} strokeWidth={1.5} aria-hidden />
                        </button>
                    )}
                </div>
            )}
            {remove.error && <span className="form-error">{friendly(remove.error)}</span>}
        </Sheet>
    );
}
