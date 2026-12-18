import { useAddMember, useMemberLink, useRemoveMember, useRenameMember, useUnlinkMember } from "@lovia/api";
import { FoldKicker } from "./foldKicker";
import type { Trip } from "@lovia/domain";
import { Check, Copy, Link, Trash2 } from "lucide-react";
import { useState } from "react";
import { friendly } from "../navigation";

function friendUrl(token: string): string {
    return `${window.location.origin}/friend/${token}`;
}

type Entry = { memberId: string | null; title: string; link: string | null; joined?: boolean };

function PeopleList({ trip }: { trip: Trip }) {
    return (
        <section className="section">
            <div className="section-head">
                <FoldKicker id="people">People</FoldKicker>
            </div>
            <ul className="panel rows-panel">
                {trip.members.map((member) => (
                    <li className="row row-tight" key={member.id}>
                        <div className="row-main">
                            <div className="row-title">{member.isMe ? "You" : member.name}</div>
                        </div>
                        <span className="row-note">{member.isOwner ? "Runs the trip" : member.joined ? "Joined" : "Not joined yet"}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

export function PeopleSection({ trip }: { trip: Trip }) {
    return trip.role === "owner" ? <PeopleManage trip={trip} /> : <PeopleList trip={trip} />;
}

function PeopleManage({ trip }: { trip: Trip }) {
    const change = useMemberLink(trip.id);
    const add = useAddMember(trip.id);
    const [adding, setAdding] = useState(false);
    const [name, setName] = useState("");
    const [copied, setCopied] = useState<string | null>(null);
    const rename = useRenameMember(trip.id);
    const removeMember = useRemoveMember(trip.id);
    const unlink = useUnlinkMember(trip.id);
    const [renaming, setRenaming] = useState<{ memberId: string; name: string } | null>(null);
    const friends = trip.members.filter((member) => !member.isOwner);

    const entries: Entry[] = [
        ...(friends.length > 0 ? [{ memberId: null, title: "Everyone", link: trip.link }] : []),
        ...friends.map((friend) => ({ memberId: friend.id, title: friend.name, link: friend.link, joined: friend.joined })),
    ];

    async function copy(entry: Entry, link: string) {
        try {
            await navigator.clipboard.writeText(friendUrl(link));
        } catch {
            return;
        }
        setCopied(entry.title);
        window.setTimeout(() => setCopied((current) => (current === entry.title ? null : current)), 2000);
    }

    function share(entry: Entry) {
        if (entry.link) return void copy(entry, entry.link);
        change.mutate(
            { memberId: entry.memberId, on: true },
            {
                onSuccess: (next) => {
                    const link = entry.memberId ? next.members.find((member) => member.id === entry.memberId)?.link : next.link;
                    if (link) void copy(entry, link);
                },
            },
        );
    }

    return (
        <section className="section">
            <div className="section-head">
                <FoldKicker id="people" empty={friends.length === 0}>People</FoldKicker>
                {!adding && (
                    <button className="btn btn-ghost link" onClick={() => setAdding(true)}>
                        Add a person
                    </button>
                )}
            </div>

            {(entries.length > 0 || adding) && (
                <ul className="panel rows-panel">
                    {entries.map((entry) =>
                        renaming && renaming.memberId === entry.memberId ? (
                            <li className="row" key={entry.memberId}>
                                <form
                                    className="add-person"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        if (!renaming.name.trim() || rename.isPending) return;
                                        rename.mutate(
                                            { memberId: renaming.memberId, name: renaming.name.trim() },
                                            { onSuccess: () => setRenaming(null) },
                                        );
                                    }}
                                >
                                    <input
                                        className="input"
                                        aria-label={`New name for ${entry.title}`}
                                        maxLength={40}
                                        autoFocus
                                        value={renaming.name}
                                        onChange={(event) => setRenaming({ ...renaming, name: event.target.value })}
                                    />
                                    <button className="btn btn-secondary btn-sm" type="submit" disabled={!renaming.name.trim() || rename.isPending}>
                                        Save
                                    </button>
                                    <button
                                        className="icon-quiet"
                                        type="button"
                                        aria-label={`Remove ${entry.title} from the trip`}
                                        title="Remove from the trip"
                                        disabled={removeMember.isPending}
                                        onClick={() => removeMember.mutate(renaming.memberId, { onSuccess: () => setRenaming(null) })}
                                    >
                                        <Trash2 size={15} strokeWidth={1.5} aria-hidden />
                                    </button>
                                    {entry.joined && (
                                        <button
                                            className="btn btn-ghost btn-sm"
                                            type="button"
                                            title="Takes the trip off their list; what they added stays"
                                            disabled={unlink.isPending}
                                            onClick={() => unlink.mutate(renaming.memberId, { onSuccess: () => setRenaming(null) })}
                                        >
                                            Remove access
                                        </button>
                                    )}
                                    <button className="btn btn-ghost btn-sm" type="button" onClick={() => setRenaming(null)}>
                                        Cancel
                                    </button>
                                </form>
                            </li>
                        ) : (
                        <li className="row row-tight" key={entry.memberId ?? "group"}>
                            {entry.memberId ? (
                                <button
                                    className="row-main row-open"
                                    title="Rename or remove"
                                    onClick={() => setRenaming({ memberId: entry.memberId ?? "", name: entry.title })}
                                >
                                    <span className="row-title">{entry.title}</span>
                                    {entry.joined && <span className="row-note">Joined</span>}
                                </button>
                            ) : (
                                <div className="row-main">
                                    <div className="row-title">{entry.title}</div>
                                </div>
                            )}
                            <button className="btn btn-ghost btn-sm" disabled={change.isPending} onClick={() => share(entry)}>
                                {copied === entry.title ? (
                                    <Check size={14} strokeWidth={1.5} aria-hidden />
                                ) : entry.link ? (
                                    <Copy size={14} strokeWidth={1.5} aria-hidden />
                                ) : (
                                    <Link size={14} strokeWidth={1.5} aria-hidden />
                                )}
                                {copied === entry.title ? "Copied" : entry.link ? "Copy link" : "Get link"}
                            </button>
                            {entry.link && (
                                <button
                                    className="icon-quiet icon-danger"
                                    aria-label={`Turn off the link for ${entry.title}`}
                                    title="Turn off this link"
                                    disabled={change.isPending}
                                    onClick={() => change.mutate({ memberId: entry.memberId, on: false })}
                                >
                                    <Trash2 size={15} strokeWidth={1.5} aria-hidden />
                                </button>
                            )}
                        </li>
                        ),
                    )}
                    {adding && (
                        <li className="row">
                            <form
                                className="add-person"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    if (!name.trim() || add.isPending) return;
                                    add.mutate(name.trim(), {
                                        onSuccess: () => {
                                            setName("");
                                            setAdding(false);
                                        },
                                    });
                                }}
                            >
                                <input
                                    className="input"
                                    aria-label="Name of the person to add"
                                    placeholder="Name"
                                    maxLength={40}
                                    autoFocus
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                />
                                <button className="btn btn-secondary btn-sm" type="submit" disabled={!name.trim() || add.isPending}>
                                    Add
                                </button>
                                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setAdding(false)}>
                                    Cancel
                                </button>
                            </form>
                        </li>
                    )}
                </ul>
            )}

            {friends.length > 0 ? (
                <span className="row-note">
                    A link opens the plan and shared documents without an account. A person's own link also shows what you
                    shared only with them.
                </span>
            ) : (
                !adding && <span className="row-note">Just you so far.</span>
            )}
            {add.error && <span className="form-error">{friendly(add.error)}</span>}
            {(rename.error ?? removeMember.error) && (
                <span className="form-error">{friendly(rename.error ?? removeMember.error)}</span>
            )}
            {change.error && <span className="form-error">{friendly(change.error)}</span>}
        </section>
    );
}
