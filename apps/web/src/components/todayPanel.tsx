import type { ClockTime, IsoDate, PlanItem, Trip } from "@lovia/domain";
import { SlotMark } from "./slotMark";
import { FileText } from "lucide-react";

type Props = {
    trip: Trip;
    today: IsoDate;
    now: ClockTime;
    onOpenItem: (item: PlanItem) => void;
    onOpenDoc: (documentId: string) => void;
    onAdd: () => void;
};

export function TodayPanel({ trip, today, now, onOpenItem, onOpenDoc, onAdd }: Props) {
    const items = trip.plan
        .filter((item) => item.day === today)
        .sort((a, b) => (a.time ?? "99:99").localeCompare(b.time ?? "99:99"));
    const next = items.find((item) => item.time !== null && item.time >= now) ?? items.find((item) => item.time === null);
    const docName = (id: string | null) => trip.documents.find((document) => document.id === id)?.name;

    if (items.length === 0) {
        return (
            <div className="panel empty">
                <span>Nothing planned for today.</span>
                <button className="btn btn-primary" onClick={onAdd}>
                    Add something
                </button>
            </div>
        );
    }

    return (
        <ul className="panel timeline">
            {items.map((item) => {
                const past = item.time !== null && item.time < now && item !== next;
                const document = docName(item.documentId);
                return (
                    <li className={`slot${past ? " slot-past" : ""}${item === next ? " slot-next" : ""}`} key={item.id}>
                        <span className="slot-time">{item.time ?? "any time"}</span>
                        <SlotMark fixed={item.fixed} />
                        <div className="row-main">
                            <button className="row-open" onClick={() => onOpenItem(item)}>
                                <span className="row-title">{item.name}</span>
                                {(item === next || item.note) && (
                                    <span className="row-note">
                                        {[item === next ? "Up next" : "", item.note].filter(Boolean).join(" · ")}
                                    </span>
                                )}
                            </button>
                            {item.documentId && document && (
                                <button className="doc-chip" onClick={() => onOpenDoc(item.documentId ?? "")}>
                                    <FileText size={13} strokeWidth={1.5} aria-hidden />
                                    {document}
                                </button>
                            )}
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
