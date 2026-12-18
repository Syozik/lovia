import type { Audience, Member } from "@lovia/domain";
import { list } from "@lovia/view";
import { useState } from "react";

type Mode = "none" | "all" | "some";

const MODES: { mode: Mode; label: string }[] = [
    { mode: "none", label: "Only me" },
    { mode: "all", label: "Everyone" },
    { mode: "some", label: "Some people" },
];

type Props = {
    name: string;
    members: readonly Member[];
    groupLink: boolean;
    value: Audience;
    onChange: (value: Audience) => void;
};

export function AudiencePicker({ name, members, groupLink, value, onChange }: Props) {
    const friends = members.filter((member) => !member.isOwner);
    const [mode, setMode] = useState<Mode>(value === "all" ? "all" : value.length > 0 ? "some" : "none");
    const picked = value === "all" ? [] : value;
    const linkless = friends.filter((friend) => picked.includes(friend.id) && friend.link === null).map((friend) => friend.name);
    const unreachable = value === "all" && !groupLink && friends.some((friend) => friend.link === null);

    function choose(next: Mode) {
        setMode(next);
        onChange(next === "all" ? "all" : []);
    }

    function toggle(id: string) {
        onChange(picked.includes(id) ? picked.filter((entry) => entry !== id) : [...picked, id]);
    }

    return (
        <div className="field">
            <span>Who can see it</span>
            <div className="seg" role="radiogroup" aria-label="Who can see it">
                {MODES.map((option) => (
                    <label className="seg-opt" key={option.mode}>
                        <input type="radio" name={name} checked={mode === option.mode} onChange={() => choose(option.mode)} />
                        {option.label}
                    </label>
                ))}
            </div>
            {mode === "some" && (
                <div className="chips-wrap audience-people">
                    {friends.map((friend) => (
                        <button
                            type="button"
                            key={friend.id}
                            aria-pressed={picked.includes(friend.id)}
                            className={`chip${picked.includes(friend.id) ? " active" : ""}`}
                            onClick={() => toggle(friend.id)}
                        >
                            {friend.name}
                        </button>
                    ))}
                </div>
            )}
            {unreachable && (
                <span className="gate-hint">There is no group link yet. Get one under People on the Trip tab.</span>
            )}
            {linkless.length > 0 && (
                <span className="gate-hint">
                    {list(linkless)} {linkless.length === 1 ? "needs" : "need"} a personal link to see this. Create it under
                    People on the Trip tab.
                </span>
            )}
        </div>
    );
}
