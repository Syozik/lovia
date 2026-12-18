import { lofitConnectUrl, useDisconnectLofit, useLofit, useLofitAccount, useTripLofit } from "@lovia/api";
import type { Trip } from "@lovia/domain";
import { useState } from "react";
import { friendly } from "../navigation";

function when(instant: string): string {
    return new Date(instant).toLocaleString("en-IE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function LofitCard({ trip }: { trip: Trip }) {
    const { data: lofit } = useLofit();
    const account = useLofitAccount();
    const track = useTripLofit(trip.id);
    const disconnect = useDisconnectLofit();
    const [leaving, setLeaving] = useState(false);
    const [opening, setOpening] = useState(false);
    const [failure, setFailure] = useState<string | null>(null);

    if (!lofit?.available) return null;

    async function connect() {
        setOpening(true);
        setFailure(null);
        try {
            window.location.assign(await lofitConnectUrl());
        } catch (error) {
            setFailure(error instanceof Error ? (friendly(error) ?? "") : "lofit could not be reached");
            setOpening(false);
        }
    }

    const error = failure ?? friendly(account.error) ?? friendly(track.error) ?? friendly(disconnect.error);

    return (
        <section className="section">
            <div className="section-head">
                <span className="kicker kicker-accent">lofit</span>
                {lofit.connected && !leaving && (
                    <button className="btn btn-ghost link" onClick={() => setLeaving(true)}>
                        Disconnect
                    </button>
                )}
            </div>

            <div className="panel form">
                {!lofit.connected && (
                    <>
                        <span className="row-note">
                            Send this trip's expenses to lofit: your share lands in your spending, tagged "trips" and "
                            {trip.name}", and what friends owe you shows as a shared expense.
                        </span>
                        <button className="btn btn-primary" disabled={opening} onClick={() => void connect()}>
                            {opening ? "Opening lofit…" : "Connect lofit"}
                        </button>
                    </>
                )}

                {lofit.connected && leaving && (
                    <>
                        <span className="row-note">
                            Disconnecting stops the sync for all your trips. What is already in lofit stays there and
                            becomes editable in lofit.
                        </span>
                        <div className="actions">
                            <button className="btn btn-secondary" onClick={() => setLeaving(false)}>
                                Stay connected
                            </button>
                            <button
                                className="btn btn-danger"
                                disabled={disconnect.isPending}
                                onClick={() => disconnect.mutate(undefined, { onSuccess: () => setLeaving(false) })}
                            >
                                Disconnect
                            </button>
                        </div>
                    </>
                )}

                {lofit.connected && !leaving && (
                    <>
                        <label className="field">
                            <span>What you pay is taken from</span>
                            <select
                                className="input"
                                value={lofit.accountId ?? ""}
                                disabled={account.isPending}
                                onChange={(event) => event.target.value && account.mutate(event.target.value)}
                            >
                                {!lofit.accountId && <option value="">Pick a lofit account</option>}
                                {lofit.accounts.map((option) => (
                                    <option key={option.id} value={option.id}>
                                        {option.name} · {option.currency}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="check-line">
                            <input
                                type="checkbox"
                                checked={trip.lofit !== null}
                                disabled={track.isPending || !lofit.accountId}
                                onChange={(event) => track.mutate(event.target.checked)}
                            />
                            Track this trip in lofit
                        </label>
                        {trip.lofit && (
                            <div className="sync-line">
                                <span className={trip.lofit.error ? "form-error" : "row-note"}>
                                    {track.isPending
                                        ? "Syncing…"
                                        : trip.lofit.error
                                          ? `Not synced: ${trip.lofit.error}`
                                          : trip.lofit.syncedAt
                                            ? `Synced ${when(trip.lofit.syncedAt)}`
                                            : "Not synced yet"}
                                </span>
                                {trip.lofit.error && !track.isPending && (
                                    <button className="btn btn-ghost link" onClick={() => track.mutate(true)}>
                                        Try again
                                    </button>
                                )}
                            </div>
                        )}
                    </>
                )}

                {error && <span className="form-error">{error}</span>}
            </div>
        </section>
    );
}
