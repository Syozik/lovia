import { useAddTrip } from "@lovia/api";
import { useState } from "react";
import { friendly } from "../navigation";
import { selectTrip } from "../selection";
import { Sheet } from "./sheet";

export function NewTripSheet({ onClose }: { onClose: () => void }) {
    const add = useAddTrip();
    const [name, setName] = useState("");
    const [startsOn, setStartsOn] = useState("");
    const [endsOn, setEndsOn] = useState("");
    const [people, setPeople] = useState("");
    const [budget, setBudget] = useState("");

    const backwards = Boolean(startsOn && endsOn && endsOn < startsOn);
    const amount = Number(budget.replace(",", "."));
    const badBudget = budget.trim() !== "" && (!Number.isFinite(amount) || amount < 0);
    const blocked = add.isPending || !name.trim() || !startsOn || !endsOn || backwards || badBudget;

    function submit() {
        if (blocked) return;
        add.mutate(
            {
                name: name.trim(),
                startsOn,
                endsOn,
                budget: budget.trim() ? Math.round(amount * 100) : null,
                members: people
                    .split(",")
                    .map((person) => person.trim())
                    .filter(Boolean),
            },
            {
                onSuccess: (trip) => {
                    selectTrip(trip.id);
                    onClose();
                },
            },
        );
    }

    return (
        <Sheet label="Plan a new trip" onClose={onClose}>
            <h4 className="sheet-title">Plan a new trip</h4>
            <form
                className="form"
                onSubmit={(event) => {
                    event.preventDefault();
                    submit();
                }}
            >
                <label className="field">
                    <span>Where to</span>
                    <input
                        className="input"
                        placeholder="Lisbon"
                        autoFocus
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                </label>

                <div className="field-row">
                    <label className="field">
                        <span>From</span>
                        <input
                            className="input"
                            type="date"
                            value={startsOn}
                            onChange={(event) => {
                                setStartsOn(event.target.value);
                                if (!endsOn) setEndsOn(event.target.value);
                            }}
                        />
                    </label>
                    <label className="field">
                        <span>To</span>
                        <input
                            className="input"
                            type="date"
                            min={startsOn}
                            value={endsOn}
                            onChange={(event) => setEndsOn(event.target.value)}
                        />
                    </label>
                </div>
                {backwards && <span className="form-error">The trip ends before it starts.</span>}

                <label className="field">
                    <span>Who else is going</span>
                    <input
                        className="input"
                        placeholder="Anna, Mark"
                        value={people}
                        onChange={(event) => setPeople(event.target.value)}
                    />
                    <span className="gate-hint">Names separated by commas. Leave empty for a solo trip.</span>
                </label>

                <label className="field">
                    <span>Budget in € (optional)</span>
                    <input
                        className="input"
                        inputMode="decimal"
                        placeholder="2400"
                        value={budget}
                        onChange={(event) => setBudget(event.target.value)}
                    />
                </label>
                {badBudget && <span className="form-error">Enter the budget as a number.</span>}

                {add.error && <span className="form-error">{friendly(add.error)}</span>}

                <button className="btn btn-primary btn-block" type="submit" disabled={blocked}>
                    {add.isPending ? "One moment…" : "Create trip"}
                </button>
            </form>
        </Sheet>
    );
}
