import { ApiError, friendDocumentUrl, useFriendOption, useFriendTrip, useFriendVote, useSession } from "@lovia/api";
import { SlotMark } from "./slotMark";
import { planByDay } from "@lovia/domain";
import type { SharedDocument } from "@lovia/domain";
import { dayRange, documentNote, isImage, list, longDay, yearOf } from "@lovia/view";
import { ChevronRight, Download, ExternalLink, FileText, Image } from "lucide-react";
import { useState } from "react";
import { DocPreview } from "./docPreview";
import { FriendMoney } from "./friendMoney";
import { IdeaList } from "./ideaList";
import { JoinTrip } from "./joinTrip";
import { SignIn } from "./signIn";
import { StayCard } from "./stayCard";
import { Sheet } from "./sheet";

function FriendDocSheet({ token, document, onClose }: { token: string; document: SharedDocument; onClose: () => void }) {
    const url = friendDocumentUrl(token, document.id);

    return (
        <Sheet label={document.name} onClose={onClose}>
            <div>
                <h4 className="sheet-title">{document.name}</h4>
                <span className="row-note">{documentNote(document)}</span>
            </div>
            <DocPreview url={url} document={document} />
            <div className="actions">
                <a className="btn btn-primary" href={url} target="_blank" rel="noreferrer">
                    <ExternalLink size={16} strokeWidth={1.5} aria-hidden />
                    Open
                </a>
                <a className="btn btn-secondary" href={friendDocumentUrl(token, document.id, true)}>
                    <Download size={16} strokeWidth={1.5} aria-hidden />
                    Download
                </a>
            </div>
        </Sheet>
    );
}

export function FriendScreen({ token }: { token: string }) {
    const { data: trip, error, isPending } = useFriendTrip(token);
    const vote = useFriendVote(token);
    const option = useFriendOption(token);
    const [viewingId, setViewingId] = useState<string | null>(null);
    const [signingIn, setSigningIn] = useState(false);
    const { data: session } = useSession();
    const viewing = trip?.documents.find((document) => document.id === viewingId);

    if (isPending) return <main className="gate" />;

    if (!trip) {
        const gone = error instanceof ApiError && error.status === 404;
        return (
            <main className="gate">
                <div className="gate-card">
                    <div className="gate-head">
                        <span className="wordmark">lovia</span>
                        <span className="gate-note">
                            {gone
                                ? "This link no longer works. Ask whoever sent it for a new one."
                                : "The trip could not be loaded. Check your connection and try again."}
                        </span>
                    </div>
                </div>
            </main>
        );
    }

    if (signingIn && !session) {
        return <SignIn note={`Sign in or create an account to join ${trip.name}.`} onBack={() => setSigningIn(false)} />;
    }

    const days = planByDay(trip).filter((entry) => entry.items.length > 0);
    const others = trip.people.filter((person) => person !== trip.you && person !== trip.owner);

    return (
        <main className="main-container">
            <div className="app-header">
                <span className="wordmark">lovia</span>
            </div>
            <div className="screen screen-plain">
                <header className="hero">
                    <span className="kicker">
                        {dayRange(trip.startsOn, trip.endsOn)} {yearOf(trip.endsOn)}
                    </span>
                    <h2 className="hero-title">{trip.name}</h2>
                    <span className="hero-people">
                        {trip.you ? `Hi ${trip.you}. ` : ""}
                        {trip.owner} shared this trip with you
                        {others.length > 0 ? `. Also going: ${list(others)}.` : "."}
                    </span>
                </header>

                <JoinTrip token={token} trip={trip} onSignIn={() => setSigningIn(true)} />

                {trip.ideas.length > 0 && (
                    <section className="section">
                        <div className="section-head">
                            <span className="kicker kicker-accent">Ideas</span>
                            {!trip.youId && <span className="row-note">Voting needs your own link</span>}
                        </div>
                        <IdeaList
                            ideas={trip.ideas}
                            people={trip.members}
                            me={trip.youId}
                            busy={false}
                            onVote={
                                trip.youId
                                    ? (ideaId, optionId, on) => vote.mutate({ ideaId, optionId, ...(on === undefined ? {} : { on }) })
                                    : undefined
                            }
                            onAddOption={trip.youId ? (ideaId, label) => option.mutate({ ideaId, label }) : undefined}
                        />
                    </section>
                )}

                {trip.stay && (
                    <section className="section">
                        <div className="section-head">
                            <span className="kicker kicker-accent">Stay</span>
                        </div>
                        <StayCard stay={trip.stay} />
                    </section>
                )}

                <section className="section">
                    <div className="section-head">
                        <span className="kicker kicker-accent">{trip.you ? "Documents shared with you" : "Shared documents"}</span>
                    </div>
                    {trip.documents.length === 0 ? (
                        <div className="panel empty">
                            <span>{trip.you ? "Nothing has been shared with you yet." : "No documents are shared with the group yet."}</span>
                        </div>
                    ) : (
                        <ul className="panel rows-panel">
                            {trip.documents.map((document) => {
                                const Icon = isImage(document) ? Image : FileText;
                                return (
                                    <li className="row" key={document.id}>
                                        <button className="row-button" onClick={() => setViewingId(document.id)}>
                                            <Icon className="row-icon" size={18} strokeWidth={1.5} aria-hidden />
                                            <span className="row-main">
                                                <span className="row-title">{document.name}</span>
                                                <span className="row-note">{documentNote(document)}</span>
                                            </span>
                                            <ChevronRight className="row-chevron" size={16} strokeWidth={1.5} aria-hidden />
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                <section className="section">
                    <div className="section-head">
                        <span className="kicker kicker-accent">Plan</span>
                    </div>
                    {days.length === 0 && (
                        <div className="panel empty">
                            <span>Nothing planned yet.</span>
                        </div>
                    )}
                    {days.map((entry) => (
                        <div className="section" key={entry.day}>
                            <span className="row-note">{longDay(entry.day)}</span>
                            <ul className="panel timeline">
                                {entry.items.map((item) => (
                                    <li className="slot" key={item.id}>
                                        <span className="slot-time">{item.time ?? "any time"}</span>
                                        <SlotMark fixed={item.fixed} />
                                        <div className="row-main">
                                            <div className="row-title">{item.name}</div>
                                            {item.note && <div className="row-note">{item.note}</div>}
                                            {item.documentId && (
                                                <button className="doc-chip" onClick={() => setViewingId(item.documentId)}>
                                                    <FileText size={13} strokeWidth={1.5} aria-hidden />
                                                    {trip.documents.find((document) => document.id === item.documentId)?.name}
                                                </button>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </section>

                <FriendMoney token={token} trip={trip} />
            </div>

            {viewing && <FriendDocSheet token={token} document={viewing} onClose={() => setViewingId(null)} />}
        </main>
    );
}
