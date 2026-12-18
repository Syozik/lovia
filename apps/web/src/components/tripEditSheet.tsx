import { useUpdateTrip } from "@lovia/api";
import type { Trip } from "@lovia/domain";
import { useState } from "react";
import { friendly, parseAmount } from "../navigation";
import { Sheet } from "./sheet";

export function TripEditSheet({ trip, onClose }: { trip: Trip; onClose: () => void }) {
    const update = useUpdateTrip(trip.id);
    const [name, setName] = useState(trip.name);
    const [startsOn, setStartsOn] = useState<string>(trip.startsOn);
    const [endsOn, setEndsOn] = useState<string>(trip.endsOn);
    const [budget, setBudget] = useState(trip.budget === null ? "" : (trip.budget / 100).toFixed(2));
    const cents = parseAmount(budget);
    const badBudget = budget.trim() !== "" && cents === null;
    const backwards = endsOn < startsOn;
    const blocked = update.isPending || !name.trim() || !startsOn || !endsOn || backwards || badBudget;

    return (
        <Sheet label="Trip details" onClose={onClose}>
            <h4 className="sheet-title">Trip details</h4>
            <form
                className="form"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (blocked) return;
                    update.mutate({ name: name.trim(), startsOn, endsOn, budget: cents }, { onSuccess: onClose });
                }}
            >
                <label className="field">
                    <span>Where to</span>
                    <input className="input" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
                </label>
                <div className="field-row">
                    <label className="field">
                        <span>From</span>
                        <input className="input" type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} />
                    </label>
                    <label className="field">
                        <span>To</span>
                        <input className="input" type="date" min={startsOn} value={endsOn} onChange={(event) => setEndsOn(event.target.value)} />
                    </label>
                </div>
                {backwards && <span className="form-error">The trip ends before it starts.</span>}
                <label className="field">
                    <span>Budget, € (optional)</span>
                    <input
                        className="input"
                        inputMode="decimal"
                        placeholder="No budget"
                        value={budget}
                        onChange={(event) => setBudget(event.target.value)}
                    />
                </label>
                {badBudget && <span className="form-error">Enter the budget as a number above zero, or leave it empty.</span>}
                {update.error && <span className="form-error">{friendly(update.error)}</span>}
                <button className="btn btn-primary btn-block" type="submit" disabled={blocked}>
                    {update.isPending ? "One moment…" : "Save"}
                </button>
            </form>
        </Sheet>
    );
}
