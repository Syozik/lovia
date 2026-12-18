import { useTrips } from "@lovia/api";
import { isoDay } from "@lovia/domain";
import { dayRange } from "@lovia/view";
import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { selectTrip } from "../selection";
import { useEscapeToClose } from "../sheets";

function Menu({ tripId, onClose }: { tripId: string; onClose: () => void }) {
    const { data: all } = useTrips();
    const today = isoDay(new Date());
    const trips = (all ?? []).filter((trip) => trip.id === tripId || (!trip.archived && trip.endsOn >= today));

    useEscapeToClose(onClose);

    function pick(id: string | null) {
        onClose();
        if (id !== tripId) selectTrip(id);
    }

    return (
        <>
            <button className="menu-scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
            <div className="menu" role="menu" aria-label="Trips">
                {trips.map((trip) => (
                    <button
                        key={trip.id}
                        role="menuitemradio"
                        aria-checked={trip.id === tripId}
                        className="menu-item"
                        onClick={() => pick(trip.id)}
                    >
                        <span className="row-main">
                            <span className="row-title">{trip.name}</span>
                            <span className="row-note">{dayRange(trip.startsOn, trip.endsOn)}</span>
                        </span>
                        {trip.id === tripId && <Check size={15} strokeWidth={1.5} aria-hidden />}
                    </button>
                ))}
                <button role="menuitem" className="menu-item menu-all" onClick={() => pick(null)}>
                    All trips
                </button>
            </div>
        </>
    );
}

export function TripMenu({ tripId, name }: { tripId: string; name: string }) {
    const [open, setOpen] = useState(false);

    return (
        <div className="trip-menu">
            <button
                className="trip-switch"
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpen((current) => !current)}
            >
                <span>{name}</span>
                <ChevronDown size={14} strokeWidth={1.5} aria-hidden />
            </button>
            {open && <Menu tripId={tripId} onClose={() => setOpen(false)} />}
        </div>
    );
}
