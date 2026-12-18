import { useAddIdea, useCloseIdea, useDeleteIdea, useVote } from "@lovia/api";
import type { Trip } from "@lovia/domain";
import { X } from "lucide-react";
import { useState } from "react";
import { friendly } from "../navigation";
import { IdeaList } from "./ideaList";
import { Sheet } from "./sheet";

function IdeaSheet({ trip, onClose }: { trip: Trip; onClose: () => void }) {
    const add = useAddIdea(trip.id);
    const [title, setTitle] = useState("");
    const [note, setNote] = useState("");
    const [options, setOptions] = useState("");
    const choices = options.split("\n").map((line) => line.trim()).filter(Boolean);
    const blocked = add.isPending || !title.trim() || choices.length === 1 || choices.length > 6;

    return (
        <Sheet label="Ask the group" onClose={onClose}>
            <h4 className="sheet-title">Ask the group</h4>
            <form
                className="form"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (blocked) return;
                    add.mutate({ title: title.trim(), note: note.trim(), options: choices }, { onSuccess: onClose });
                }}
            >
                <label className="field">
                    <span>What are you deciding</span>
                    <input
                        className="input"
                        placeholder="Day trip to Sintra?"
                        maxLength={80}
                        autoFocus
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                    />
                </label>
                <label className="field">
                    <span>Details (optional)</span>
                    <input
                        className="input"
                        placeholder="€ 35 each, leaves at 9:00"
                        maxLength={200}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                    />
                </label>
                <label className="field">
                    <span>Options, one per line</span>
                    <textarea
                        className="input"
                        rows={3}
                        placeholder="Leave empty for Yes / No"
                        value={options}
                        onChange={(event) => setOptions(event.target.value)}
                    />
                </label>
                {choices.length === 1 && <span className="form-error">Add a second option, or leave it empty for Yes / No.</span>}
                {choices.length > 6 && <span className="form-error">Six options at most.</span>}
                {add.error && <span className="form-error">{friendly(add.error)}</span>}
                <button className="btn btn-primary btn-block" type="submit" disabled={blocked}>
                    {add.isPending ? "One moment…" : "Ask"}
                </button>
            </form>
        </Sheet>
    );
}

export function IdeasSection({ trip }: { trip: Trip }) {
    const vote = useVote(trip.id);
    const close = useCloseIdea(trip.id);
    const remove = useDeleteIdea(trip.id);
    const [asking, setAsking] = useState(false);
    const owner = trip.members.find((member) => member.isOwner);
    const error = vote.error ?? close.error ?? remove.error;

    return (
        <section className="section">
            <div className="section-head">
                <span className="kicker kicker-accent">Ideas</span>
                <button className="btn btn-ghost link" onClick={() => setAsking(true)}>
                    Ask the group
                </button>
            </div>
            {trip.ideas.length === 0 ? (
                <div className="panel empty">
                    <span>Nothing to decide yet. Ask about dates, a day trip or a booking and everyone votes from their link.</span>
                </div>
            ) : (
                <IdeaList
                    ideas={trip.ideas}
                    people={trip.members}
                    me={owner?.id ?? null}
                    busy={vote.isPending}
                    onVote={(ideaId, optionId) => vote.mutate({ ideaId, optionId })}
                    actions={(idea) => (
                        <>
                            <button
                                className="btn btn-ghost btn-sm"
                                disabled={close.isPending}
                                onClick={() => close.mutate({ ideaId: idea.id, closed: !idea.closed })}
                            >
                                {idea.closed ? "Reopen" : "Close"}
                            </button>
                            <button
                                className="icon-quiet"
                                aria-label={`Remove ${idea.title}`}
                                disabled={remove.isPending}
                                onClick={() => remove.mutate(idea.id)}
                            >
                                <X size={15} strokeWidth={1.5} aria-hidden />
                            </button>
                        </>
                    )}
                />
            )}
            {error && <span className="form-error">{friendly(error)}</span>}
            {asking && <IdeaSheet trip={trip} onClose={() => setAsking(false)} />}
        </section>
    );
}
