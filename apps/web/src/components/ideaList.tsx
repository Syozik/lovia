import type { Idea, IdeaOption } from "@lovia/domain";
import { list } from "@lovia/view";
import { Check, Plus, Square, SquareCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

type Person = { id: string; name: string; isOwner: boolean };

type Props = {
    ideas: readonly Idea[];
    people: readonly Person[];
    me: string | null;
    busy: boolean;
    onVote?: ((ideaId: string, optionId: string | null, on?: boolean) => void) | undefined;
    onAddOption?: ((ideaId: string, label: string) => void) | undefined;
    onPlan?: ((idea: Idea, option: IdeaOption) => void) | undefined;
    actions?: (idea: Idea) => ReactNode;
};

function AddOption({ onAdd }: { onAdd: (label: string) => void }) {
    const [adding, setAdding] = useState(false);
    const [label, setLabel] = useState("");

    if (!adding) {
        return (
            <button className="btn btn-ghost link idea-add" onClick={() => setAdding(true)}>
                <Plus size={13} strokeWidth={1.5} aria-hidden />
                Add an option
            </button>
        );
    }
    return (
        <form
            className="add-person"
            onSubmit={(event) => {
                event.preventDefault();
                if (!label.trim()) return;
                onAdd(label.trim());
                setLabel("");
                setAdding(false);
            }}
        >
            <input
                className="input"
                aria-label="New option"
                placeholder="Another option"
                maxLength={60}
                autoFocus
                value={label}
                onChange={(event) => setLabel(event.target.value)}
            />
            <button className="btn btn-secondary btn-sm" type="submit" disabled={!label.trim()}>
                Add
            </button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setAdding(false)}>
                Cancel
            </button>
        </form>
    );
}

export function IdeaList({ ideas, people, me, busy, onVote, onAddOption, onPlan, actions }: Props) {
    const nameOf = (id: string) => (id === me ? "you" : (people.find((person) => person.id === id)?.name ?? "someone"));

    return (
        <>
            {ideas.map((idea) => {
                const voted = new Set(idea.options.flatMap((option) => option.votes));
                const waiting = people.filter((person) => !voted.has(person.id)).map((person) => nameOf(person.id));
                const most = Math.max(...idea.options.map((option) => option.votes.length));
                const winners = most > 0 ? idea.options.filter((option) => option.votes.length === most) : [];
                const Box = idea.multi ? SquareCheck : Check;

                return (
                    <div className="panel idea" key={idea.id}>
                        <div className="idea-head">
                            <div className="row-main">
                                <div className="row-title">{idea.title}</div>
                                <div className="row-note">
                                    {[idea.note, idea.multi && !idea.closed ? "Pick all that work for you" : ""]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </div>
                            </div>
                            {actions?.(idea)}
                        </div>
                        <div className="idea-options">
                            {idea.options.map((option) => {
                                const mine = me !== null && option.votes.includes(me);
                                const leading = idea.closed && winners.includes(option);
                                return (
                                    <button
                                        key={option.id}
                                        className={`idea-option${mine ? " mine" : ""}${leading ? " leading" : ""}`}
                                        role={idea.multi ? "checkbox" : undefined}
                                        aria-checked={idea.multi ? mine : undefined}
                                        aria-pressed={idea.multi ? undefined : mine}
                                        disabled={busy || idea.closed || !onVote}
                                        onClick={() =>
                                            idea.multi
                                                ? onVote?.(idea.id, option.id, !mine)
                                                : onVote?.(idea.id, mine ? null : option.id)
                                        }
                                    >
                                        <span className="idea-option-label">
                                            {mine && <Box size={14} strokeWidth={2} aria-hidden />}
                                            {!mine && idea.multi && !idea.closed && (
                                                <Square className="idea-box" size={14} strokeWidth={1.5} aria-hidden />
                                            )}
                                            {option.label}
                                        </span>
                                        <span className="row-note">
                                            {option.votes.length === 0
                                                ? "nobody yet"
                                                : `${idea.multi ? `${option.votes.length} · ` : ""}${list(option.votes.map(nameOf))}`}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                        {!idea.closed && onAddOption && idea.options.length < 8 && (
                            <AddOption onAdd={(label) => onAddOption(idea.id, label)} />
                        )}
                        <span className="row-note">
                            {idea.closed
                                ? winners.length === 0
                                    ? "Closed without votes"
                                    : winners.length === 1
                                      ? `Decided: ${winners[0]?.label}`
                                      : `Tied: ${list(winners.map((option) => option.label))}`
                                : waiting.length === 0
                                  ? "Everyone has answered"
                                  : `Waiting for ${list(waiting)}`}
                        </span>
                        {idea.closed && onPlan && winners.length > 0 && (
                            <div className="idea-plan">
                                {winners.map((option) => (
                                    <button key={option.id} className="btn btn-secondary btn-sm" onClick={() => onPlan(idea, option)}>
                                        <Plus size={13} strokeWidth={1.5} aria-hidden />
                                        {winners.length === 1 ? "Add to plan" : `Add ${option.label} to plan`}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                );
            })}
        </>
    );
}
