import type { Trip, TripDocument } from "@lovia/domain";
import { audienceNote, documentNote, isImage, plural } from "@lovia/view";
import { ChevronRight, FileText, Image, Plus } from "lucide-react";
import { DOC_GROUPS } from "../docGroups";
import type { AddTarget } from "../navigation";

type Props = {
    trip: Trip;
    onAdd: (target: AddTarget) => void;
    onOpen: (document: TripDocument) => void;
};

export function DocsTab({ trip, onAdd, onOpen }: Props) {
    const groups = DOC_GROUPS.map((group) => ({
        ...group,
        documents: trip.documents.filter((document) => document.kind === group.kind),
    })).filter((group) => group.documents.length > 0);

    return (
        <>
            <header className="hero">
                <span className="kicker">Docs</span>
                <h3 className="screen-title">
                    {trip.documents.length === 0 ? "No documents yet" : plural(trip.documents.length, "document")}
                </h3>
            </header>

            {groups.length === 0 && (
                <div className="panel empty">
                    <span>Keep tickets, bookings and passport scans here, next to the plan.</span>
                </div>
            )}

            {groups.map((group) => (
                <section className="section" key={group.kind}>
                    <div className="section-head">
                        <span className="kicker kicker-accent">{group.label}</span>
                    </div>
                    <ul className="panel rows-panel">
                        {group.documents.map((document) => {
                            const Icon = isImage(document) ? Image : FileText;
                            return (
                                <li className="row" key={document.id}>
                                    <button className="row-button" onClick={() => onOpen(document)}>
                                        <Icon className="row-icon" size={18} strokeWidth={1.5} aria-hidden />
                                        <span className="row-main">
                                            <span className="row-title">{document.name}</span>
                                            <span className="row-note">{documentNote(document)}</span>
                                            {trip.members.length > 1 && (
                                                <span className="row-note">
                                                    {audienceNote(document.sharedWith, trip.members)}
                                                </span>
                                            )}
                                        </span>
                                        <ChevronRight className="row-chevron" size={16} strokeWidth={1.5} aria-hidden />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ))}

            <button className="btn btn-primary btn-block" onClick={() => onAdd({ kind: "doc" })}>
                <Plus size={16} strokeWidth={1.5} aria-hidden />
                Add a document
            </button>
        </>
    );
}
