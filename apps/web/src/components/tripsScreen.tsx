import { useTrips } from "@lovia/api";
import { SettingsSheet } from "./settingsSheet";
import { isoDay } from "@lovia/domain";
import type { TripSummary } from "@lovia/domain";
import { dayRange, plural, whenLabel, yearOf } from "@lovia/view";
import { Plus, Settings } from "lucide-react";
import { useState } from "react";
import { selectTrip } from "../selection";
import { NewTripSheet } from "./newTripSheet";

function TripCard({ trip, today }: { trip: TripSummary; today: string }) {
    const others = trip.memberNames.length - 1;
    return (
        <button className="trip-card" onClick={() => selectTrip(trip.id)}>
            <span className="kicker kicker-accent">{trip.archived ? "archived" : whenLabel(trip, today)}</span>
            <span className="trip-card-title">{trip.name}</span>
            <span className="trip-card-meta">
                {dayRange(trip.startsOn, trip.endsOn)} {yearOf(trip.endsOn)}
                {others > 0 ? ` · you and ${plural(others, "other")}` : ""}
            </span>
            <span className="trip-card-meta">
                {plural(trip.planCount, "plan item")} · {trip.todoDone} of {trip.todoCount} to-dos done
            </span>
        </button>
    );
}

export function TripsScreen({ onSignOut }: { onSignOut: () => void }) {
    const [settings, setSettings] = useState(false);
    const { data: trips, isPending, error } = useTrips();
    const [creating, setCreating] = useState(false);
    const today = isoDay(new Date());
    const [showArchived, setShowArchived] = useState(false);
    const live = (trips ?? []).filter((trip) => !trip.archived);
    const archived = (trips ?? []).filter((trip) => trip.archived).reverse();
    const upcoming = live.filter((trip) => trip.endsOn >= today);
    const past = live.filter((trip) => trip.endsOn < today).reverse();

    return (
        <main className="main-container">
            <div className="app-header">
                <span className="wordmark">lovia</span>
                <button
                    className="btn btn-ghost btn-icon"
                    style={{ marginLeft: "auto" }}
                    aria-label="Settings"
                    onClick={() => setSettings(true)}
                >
                    <Settings size={16} strokeWidth={1.5} aria-hidden />
                </button>
                {settings && <SettingsSheet onClose={() => setSettings(false)} onSignOut={onSignOut} />}
            </div>

            <div className="screen screen-plain">
                <h3 className="screen-title">Your trips</h3>

                {error && <p className="empty">Your trips could not be loaded. Check your connection.</p>}

                {!isPending && !error && trips?.length === 0 && (
                    <div className="panel empty">
                        <span>No trips yet. Start with where you are going and when.</span>
                    </div>
                )}

                {upcoming.length > 0 && (
                    <section className="section">
                        <span className="kicker">Upcoming</span>
                        {upcoming.map((trip) => (
                            <TripCard key={trip.id} trip={trip} today={today} />
                        ))}
                    </section>
                )}

                {past.length > 0 && (
                    <section className="section">
                        <span className="kicker">Past</span>
                        {past.map((trip) => (
                            <TripCard key={trip.id} trip={trip} today={today} />
                        ))}
                    </section>
                )}

                {archived.length > 0 && (
                    <section className="section">
                        <div className="section-head">
                            <span className="kicker">Archived</span>
                            <button className="btn btn-ghost link" onClick={() => setShowArchived(!showArchived)}>
                                {showArchived ? "Hide" : `Show ${archived.length}`}
                            </button>
                        </div>
                        {showArchived && archived.map((trip) => <TripCard key={trip.id} trip={trip} today={today} />)}
                    </section>
                )}

                <button className="btn btn-primary btn-block" onClick={() => setCreating(true)}>
                    <Plus size={16} strokeWidth={1.5} aria-hidden />
                    Plan a new trip
                </button>
            </div>

            {creating && <NewTripSheet onClose={() => setCreating(false)} />}
        </main>
    );
}
