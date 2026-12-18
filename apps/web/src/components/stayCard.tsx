import type { Stay } from "@lovia/domain";
import { MapPin } from "lucide-react";

const FACTS: { key: keyof Stay; label: string }[] = [
    { key: "checkIn", label: "Check-in" },
    { key: "checkOut", label: "Check-out" },
    { key: "wifi", label: "Wifi" },
    { key: "doorCode", label: "Door code" },
];

export function StayCard({ stay }: { stay: Stay }) {
    const facts = FACTS.filter((fact) => stay[fact.key]);

    return (
        <div className="panel stay">
            {stay.place && <span className="next-name">{stay.place}</span>}
            {stay.address && (
                <a
                    className="stay-address"
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stay.address)}`}
                    target="_blank"
                    rel="noreferrer"
                >
                    <MapPin size={14} strokeWidth={1.5} aria-hidden />
                    {stay.address}
                </a>
            )}
            {facts.length > 0 && (
                <dl className="facts">
                    {facts.map((fact) => (
                        <div key={fact.key}>
                            <dt>{fact.label}</dt>
                            <dd>{stay[fact.key]}</dd>
                        </div>
                    ))}
                </dl>
            )}
            {stay.notes && <span className="row-note stay-notes">{stay.notes}</span>}
        </div>
    );
}
