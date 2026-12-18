import { Ticket } from "lucide-react";

export function SlotMark({ fixed }: { fixed: boolean }) {
    if (!fixed) return <span className="slot-dot" role="img" aria-label="Flexible" title="Flexible" />;
    return (
        <span className="slot-mark" role="img" aria-label="Booked" title="Booked">
            <Ticket size={14} strokeWidth={1.75} aria-hidden />
        </span>
    );
}
