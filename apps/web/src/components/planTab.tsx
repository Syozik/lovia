import { useDeletePlanItem } from "@lovia/api";
import { isoDay, planByDay } from "@lovia/domain";
import type { Trip } from "@lovia/domain";
import { longDay, shortDay } from "@lovia/view";
import { FileText, Plus, X } from "lucide-react";
import { useState } from "react";
import type { AddTarget } from "../navigation";

type Props = {
    trip: Trip;
    onAdd: (target: AddTarget) => void;
    onOpenDoc: (documentId: string) => void;
};

export function PlanTab({ trip, onAdd, onOpenDoc }: Props) {
    const docName = (id: string | null) => trip.documents.find((document) => document.id === id)?.name;
    const days = planByDay(trip);
    const remove = useDeletePlanItem(trip.id);
    const [day, setDay] = useState(() => {
        const today = isoDay(new Date());
        const first = days.find((entry) => entry.day === today) ?? days.find((entry) => entry.items.length > 0);
        return first?.day ?? trip.startsOn;
    });
    const items = days.find((entry) => entry.day === day)?.items ?? [];

    return (
        <>
            <header className="hero">
                <span className="kicker">Plan</span>
                <h3 className="screen-title">{longDay(day)}</h3>
            </header>

            <div className="chips" role="tablist" aria-label="Days">
                {days.map((entry) => (
                    <button
                        key={entry.day}
                        role="tab"
                        aria-selected={entry.day === day}
                        className={`chip${entry.day === day ? " active" : ""}`}
                        onClick={() => setDay(entry.day)}
                    >
                        {shortDay(entry.day)}
                        {entry.items.length > 0 && <span className="chip-count">{entry.items.length}</span>}
                    </button>
                ))}
            </div>

            {items.length > 0 ? (
                <ul className="panel timeline">
                    {items.map((item) => (
                        <li className="slot" key={item.id}>
                            <span className="slot-time">{item.time ?? "any time"}</span>
                            <span
                                className={`slot-dot${item.fixed ? " fixed" : ""}`}
                                title={item.fixed ? "Booked" : "Can move"}
                            />
                            <div className="row-main">
                                <button className="row-open" onClick={() => onAdd({ kind: "plan", plan: item })}>
                                    <span className="row-title">{item.name}</span>
                                    <span className="row-note">
                                        {[item.fixed ? "Booked" : "Can move", item.note].filter(Boolean).join(" · ")}
                                    </span>
                                </button>
                                {item.documentId && docName(item.documentId) && (
                                    <button className="doc-chip" onClick={() => onOpenDoc(item.documentId ?? "")}>
                                        <FileText size={13} strokeWidth={1.5} aria-hidden />
                                        {docName(item.documentId)}
                                    </button>
                                )}
                            </div>
                            <button
                                className="icon-quiet"
                                aria-label={`Remove ${item.name}`}
                                onClick={() => remove.mutate(item.id)}
                            >
                                <X size={15} strokeWidth={1.5} aria-hidden />
                            </button>
                        </li>
                    ))}
                </ul>
            ) : (
                <div className="panel empty">
                    <span>Nothing planned for {longDay(day)}.</span>
                </div>
            )}

            <button className="btn btn-primary btn-block" onClick={() => onAdd({ kind: "plan", day })}>
                <Plus size={16} strokeWidth={1.5} aria-hidden />
                Add to {shortDay(day)}
            </button>
        </>
    );
}
