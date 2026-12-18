import { ApiError, signOut, useSession, useTrip, useWarmTrips } from "@lovia/api";
import { SettingsSheet } from "./components/settingsSheet";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CalendarDays, FileText, Luggage, Plus, Settings, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import "./App.css";
import { AddSheet } from "./components/addSheet";
import { DocSheet } from "./components/docSheet";
import { DocsTab } from "./components/docsTab";
import { FriendScreen } from "./components/friendScreen";
import { MoneyTab } from "./components/moneyTab";
import { PlanTab } from "./components/planTab";
import { SignIn } from "./components/signIn";
import { TabButton } from "./components/tabButton";
import { TripMenu } from "./components/tripMenu";
import { TripTab } from "./components/tripTab";
import { TripsScreen } from "./components/tripsScreen";
import type { AddTarget, TabName } from "./navigation";
import { selectTrip, useSelectedTrip } from "./selection";

const TABS: { name: TabName; label: string; Icon: LucideIcon }[] = [
    { name: "trip", label: "Trip", Icon: Luggage },
    { name: "plan", label: "Plan", Icon: CalendarDays },
    { name: "docs", label: "Docs", Icon: FileText },
    { name: "money", label: "Money", Icon: Wallet },
];

const backFromLofit = new URLSearchParams(window.location.search).has("lofit");
if (backFromLofit) window.history.replaceState(null, "", window.location.pathname + window.location.hash);

function TripShell({ tripId, onSignOut }: { tripId: string; onSignOut: () => void }) {
    useWarmTrips();
    const [settings, setSettings] = useState(false);
    const { data: trip, error } = useTrip(tripId);
    const [tab, setTab] = useState<TabName>(backFromLofit ? "money" : "trip");
    const [adding, setAdding] = useState<AddTarget | null>(null);
    const [viewingId, setViewingId] = useState<string | null>(null);
    const viewing = trip?.documents.find((document) => document.id === viewingId);
    const missing = error instanceof ApiError && error.status === 404;

    useEffect(() => {
        if (missing) selectTrip(null);
    }, [missing]);

    function tabButton({ name, label, Icon }: (typeof TABS)[number]) {
        return <TabButton key={name} title={label} icon={Icon} onClick={() => setTab(name)} isActive={tab === name} />;
    }

    return (
        <main className="main-container">
            <div className="app-header">
                <button className="wordmark wordmark-link" aria-label="lovia, all trips" onClick={() => selectTrip(null)}>
                    lovia
                </button>
                <TripMenu tripId={tripId} name={trip?.name ?? "…"} />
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

            {trip ? (
                <div className={`screen screen-${tab}`} key={tab}>
                    {tab === "trip" && (
                        <TripTab trip={trip} onAdd={setAdding} onOpenPlan={() => setTab("plan")} onOpenDoc={setViewingId} />
                    )}
                    {tab === "plan" && <PlanTab key={trip.id} trip={trip} onAdd={setAdding} onOpenDoc={setViewingId} />}
                    {tab === "docs" && (
                        <DocsTab trip={trip} onAdd={setAdding} onOpen={(document) => setViewingId(document.id)} />
                    )}
                    {tab === "money" && <MoneyTab trip={trip} onAdd={setAdding} />}
                </div>
            ) : (
                <div className="screen">
                    {error && !missing && <p className="empty">This trip could not be loaded. Check your connection.</p>}
                </div>
            )}

            <div className="tabs">
                {TABS.slice(0, 2).map(tabButton)}
                <button className="tab-add" aria-label="Add to the trip" onClick={() => setAdding({ kind: tab === "docs" ? "doc" : tab === "money" ? "expense" : "plan" })}>
                    <Plus size={22} strokeWidth={1.5} aria-hidden />
                </button>
                {TABS.slice(2).map(tabButton)}
            </div>

            {viewing && trip && <DocSheet key={viewing.id} trip={trip} document={viewing} onClose={() => setViewingId(null)} />}
            {adding && trip && (
                <AddSheet
                    key={adding.plan?.id ?? adding.todo?.id ?? adding.expense?.id ?? "new"}
                    trip={trip}
                    target={adding}
                    onClose={() => setAdding(null)}
                />
            )}
        </main>
    );
}

function friendToken(): string | null {
    const path = /^\/friend\/([\w-]+)\/?$/.exec(window.location.pathname)?.[1];
    return path ?? /^#\/friend\/([\w-]+)$/.exec(window.location.hash)?.[1] ?? null;
}

function subscribeToHash(listener: () => void): () => void {
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
}

function App() {
    const token = useSyncExternalStore(subscribeToHash, friendToken);
    return token ? <FriendScreen token={token} /> : <SignedApp />;
}

function SignedApp() {
    const { data: session, isPending } = useSession();
    const queryClient = useQueryClient();
    const tripId = useSelectedTrip();

    if (isPending) return <main className="gate" />;
    if (!session) return <SignIn />;

    async function leave() {
        await signOut();
        selectTrip(null);
        queryClient.clear();
    }

    return tripId ? (
        <TripShell key={tripId} tripId={tripId} onSignOut={() => void leave()} />
    ) : (
        <TripsScreen onSignOut={() => void leave()} />
    );
}

export default App;
