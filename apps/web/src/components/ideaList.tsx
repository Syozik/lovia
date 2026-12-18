import type { Idea } from "@lovia/domain";
import { list } from "@lovia/view";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

type Person = { id: string; name: string; isOwner: boolean };

type Props = {
    ideas: readonly Idea[];
    people: readonly Person[];
    me: string | null;
    busy: boolean;
    onVote?: ((ideaId: string, optionId: string | null) => void) | undefined;
    actions?: (idea: Idea) => ReactNode;
};

export function IdeaList({ ideas, people, me, busy, onVote, actions }: Props) {
    const nameOf = (id: string) => (id === me ? "you" : (people.find((person) => person.id === id)?.name ?? "someone"));

    return (
        <>
            {ideas.map((idea) => {
                const voted = new Set(idea.options.flatMap((option) => option.votes));
                const waiting = people.filter((person) => !voted.has(person.id)).map((person) => nameOf(person.id));
                const most = Math.max(...idea.options.map((option) => option.votes.length));

                return (
                    <div className="panel idea" key={idea.id}>
                        <div className="idea-head">
                            <div className="row-main">
                                <div className="row-title">{idea.title}</div>
                                {idea.note && <div className="row-note">{idea.note}</div>}
                            </div>
                            {actions?.(idea)}
                        </div>
                        <div className="idea-options">
                            {idea.options.map((option) => {
                                const mine = me !== null && option.votes.includes(me);
                                const leading = idea.closed && most > 0 && option.votes.length === most;
                                return (
                                    <button
                                        key={option.id}
                                        className={`idea-option${mine ? " mine" : ""}${leading ? " leading" : ""}`}
                                        aria-pressed={mine}
                                        disabled={busy || idea.closed || !onVote}
                                        onClick={() => onVote?.(idea.id, mine ? null : option.id)}
                                    >
                                        <span className="idea-option-label">
                                            {mine && <Check size={14} strokeWidth={2} aria-hidden />}
                                            {option.label}
                                        </span>
                                        <span className="row-note">
                                            {option.votes.length === 0 ? "nobody yet" : list(option.votes.map(nameOf))}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                        <span className="row-note">
                            {idea.closed
                                ? "Decided"
                                : waiting.length === 0
                                  ? "Everyone has answered"
                                  : `Waiting for ${list(waiting)}`}
                        </span>
                    </div>
                );
            })}
        </>
    );
}
