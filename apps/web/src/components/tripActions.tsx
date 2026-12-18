import { useArchiveTrip, useDeleteTrip } from "@lovia/api";
import type { Trip } from "@lovia/domain";
import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { useState } from "react";
import { friendly } from "../navigation";
import { selectTrip } from "../selection";

export function TripActions({ trip }: { trip: Trip }) {
    const archive = useArchiveTrip(trip.id);
    const remove = useDeleteTrip();
    const [confirming, setConfirming] = useState(false);
    const error = friendly(archive.error) ?? friendly(remove.error);

    return (
        <section className="section">
            <div className="section-head">
                <span className="kicker kicker-accent">This trip</span>
            </div>
            {confirming ? (
                <div className="panel form above-tabs" ref={(node) => node?.scrollIntoView({ block: "nearest" })}>
                    <span className="row-note">
                        Deleting {trip.name} removes its plan, to-dos, documents and expenses for good, and its links stop
                        working.{trip.lofit ? " What is already in lofit stays there." : ""}
                    </span>
                    <div className="actions">
                        <button className="btn btn-secondary" onClick={() => setConfirming(false)}>
                            Keep it
                        </button>
                        <button
                            className="btn btn-danger"
                            disabled={remove.isPending}
                            onClick={() => remove.mutate(trip.id, { onSuccess: () => selectTrip(null) })}
                        >
                            {remove.isPending ? "Deleting…" : "Delete for good"}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="actions">
                    <button
                        className="btn btn-secondary"
                        disabled={archive.isPending}
                        onClick={() =>
                            archive.mutate(!trip.archived, { onSuccess: (next) => next.archived && selectTrip(null) })
                        }
                    >
                        {trip.archived ? (
                            <ArchiveRestore size={16} strokeWidth={1.5} aria-hidden />
                        ) : (
                            <Archive size={16} strokeWidth={1.5} aria-hidden />
                        )}
                        {trip.archived ? "Unarchive" : "Archive"}
                    </button>
                    <button className="btn btn-secondary" onClick={() => setConfirming(true)}>
                        <Trash2 size={16} strokeWidth={1.5} aria-hidden />
                        Delete
                    </button>
                </div>
            )}
            {trip.archived && !confirming && <span className="row-note">Archived: hidden from your trips list and the trip menu.</span>}
            {error && <span className="form-error">{error}</span>}
        </section>
    );
}
