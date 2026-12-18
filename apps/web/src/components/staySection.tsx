import { useUpdateTrip } from "@lovia/api";
import { FoldKicker } from "./foldKicker";
import type { Stay, Trip } from "@lovia/domain";
import { useState } from "react";
import { friendly } from "../navigation";
import { Sheet } from "./sheet";
import { StayCard } from "./stayCard";

const EMPTY: Stay = { place: "", address: "", checkIn: "", checkOut: "", wifi: "", doorCode: "", notes: "" };

const FIELDS: { key: keyof Stay; label: string; placeholder: string; max: number }[] = [
    { key: "place", label: "Place", placeholder: "Alfama flat", max: 80 },
    { key: "address", label: "Address", placeholder: "Rua dos Remédios 12, Lisbon", max: 200 },
    { key: "checkIn", label: "Check-in", placeholder: "Fri from 15:00", max: 40 },
    { key: "checkOut", label: "Check-out", placeholder: "Wed by 11:00", max: 40 },
    { key: "wifi", label: "Wifi", placeholder: "Network and password", max: 120 },
    { key: "doorCode", label: "Door code", placeholder: "Or where the key is", max: 60 },
];

function StaySheet({ trip, onClose }: { trip: Trip; onClose: () => void }) {
    const update = useUpdateTrip(trip.id);
    const [stay, setStay] = useState<Stay>(trip.stay ?? EMPTY);
    const blank = Object.values(stay).every((value) => !value.trim());

    return (
        <Sheet label="Where you are staying" onClose={onClose}>
            <h4 className="sheet-title">Where you are staying</h4>
            <form
                className="form"
                onSubmit={(event) => {
                    event.preventDefault();
                    update.mutate({ stay: blank ? null : stay }, { onSuccess: onClose });
                }}
            >
                {FIELDS.map((field) => (
                    <label className="field" key={field.key}>
                        <span>{field.label}</span>
                        <input
                            className="input"
                            placeholder={field.placeholder}
                            maxLength={field.max}
                            value={stay[field.key]}
                            onChange={(event) => setStay({ ...stay, [field.key]: event.target.value })}
                        />
                    </label>
                ))}
                <label className="field">
                    <span>Notes</span>
                    <textarea
                        className="input"
                        rows={3}
                        maxLength={500}
                        placeholder="Host's number, where to park, bin day"
                        value={stay.notes}
                        onChange={(event) => setStay({ ...stay, notes: event.target.value })}
                    />
                </label>
                <span className="row-note">Anyone with a link to this trip sees these details.</span>
                {update.error && <span className="form-error">{friendly(update.error)}</span>}
                <button className="btn btn-primary btn-block" type="submit" disabled={update.isPending}>
                    {update.isPending ? "One moment…" : "Save"}
                </button>
            </form>
        </Sheet>
    );
}

export function StaySection({ trip }: { trip: Trip }) {
    const [editing, setEditing] = useState(false);

    return (
        <section className="section">
            <div className="section-head">
                <FoldKicker id="stay" empty={!trip.stay}>Stay</FoldKicker>
                {trip.role === "owner" && (
                    <button className="btn btn-ghost link" onClick={() => setEditing(true)}>
                        {trip.stay ? "Edit" : "Add details"}
                    </button>
                )}
            </div>
            {trip.stay ? (
                <StayCard stay={trip.stay} />
            ) : (
                <div className="panel empty">
                    <span>Address, check-in time, wifi and door code, in one place for everyone.</span>
                </div>
            )}
            {editing && <StaySheet trip={trip} onClose={() => setEditing(false)} />}
        </section>
    );
}
