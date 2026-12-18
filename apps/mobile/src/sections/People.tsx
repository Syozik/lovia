import { useAddMember, useMemberLink, useRemoveMember, useRenameMember, useUnlinkMember } from "@lovia/api";
import { FoldSection } from "../components/FoldSection";
import type { Trip } from "@lovia/domain";
import * as Clipboard from "expo-clipboard";
import { Check, Copy, Link, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { Sheet, SheetActions } from "../components/Sheet";
import { friendUrl } from "../config";
import { friendly } from "../format";
import { useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

type Entry = { memberId: string | null; title: string; link: string | null };

function PeopleList({ trip }: { trip: Trip }) {
    const ui = useStyles(makeUi);
    return (
        <FoldSection id="people" label="People">
            <View style={ui.panel}>
                {trip.members.map((member, index) => (
                    <View key={member.id} style={[ui.row, index > 0 && ui.rowDivider]}>
                        <View style={ui.rowMain}>
                            <Text style={ui.rowTitle}>{member.isMe ? "You" : member.name}</Text>
                        </View>
                        <Text style={ui.rowNote}>
                            {member.isOwner ? "Runs the trip" : member.joined ? "Joined" : "Not joined yet"}
                        </Text>
                    </View>
                ))}
            </View>
        </FoldSection>
    );
}

export function PeopleSection({ trip }: { trip: Trip }) {
    return trip.role === "owner" ? <PeopleManage trip={trip} /> : <PeopleList trip={trip} />;
}

function PeopleManage({ trip }: { trip: Trip }) {
    const ui = useStyles(makeUi);
    const { colors } = useTheme();
    const change = useMemberLink(trip.id);
    const add = useAddMember(trip.id);
    const rename = useRenameMember(trip.id);
    const remove = useRemoveMember(trip.id);
    const [copied, setCopied] = useState<string | null>(null);
    const [adding, setAdding] = useState(false);
    const [name, setName] = useState("");
    const unlink = useUnlinkMember(trip.id);
    const [editing, setEditing] = useState<string | null>(null);
    const [edited, setEdited] = useState("");
    const friends = trip.members.filter((member) => !member.isOwner);
    const entries: Entry[] =
        friends.length === 0
            ? []
            : [
                  { memberId: null, title: "Everyone", link: trip.link },
                  ...friends.map((friend) => ({ memberId: friend.id, title: friend.name, link: friend.link })),
              ];
    const error = friendly(add.error) ?? friendly(change.error) ?? friendly(rename.error) ?? friendly(remove.error);

    async function copy(entry: Entry, token: string) {
        await Clipboard.setStringAsync(friendUrl(token));
        setCopied(entry.title);
        setTimeout(() => setCopied((current) => (current === entry.title ? null : current)), 1800);
    }

    function share(entry: Entry) {
        if (entry.link) {
            void copy(entry, entry.link);
            return;
        }
        change.mutate(
            { memberId: entry.memberId, on: true },
            {
                onSuccess: (next) => {
                    const token =
                        entry.memberId === null ? next.link : next.members.find((member) => member.id === entry.memberId)?.link;
                    if (token) void copy(entry, token);
                },
            },
        );
    }

    function startEdit(entry: Entry) {
        if (entry.memberId === null) return;
        add.reset();
        rename.reset();
        remove.reset();
        setEditing(entry.memberId);
        setEdited(entry.title);
    }

    function saveName(memberId: string) {
        const next = edited.trim();
        if (!next) return;
        rename.mutate({ memberId, name: next }, { onSuccess: () => setEditing(null) });
    }

    function addPerson() {
        if (!name.trim() || add.isPending) return;
        add.mutate(name.trim(), {
            onSuccess: () => {
                setName("");
                setAdding(false);
            },
        });
    }

    return (
        <FoldSection
            id="people"
            empty={friends.length === 0}
            label="People"
            action={
                <>
                <Text style={ui.link} onPress={() => setAdding(true)}>
                    Add a person
                </Text>
                </>
            }
        >

            {entries.length > 0 && (
                <View style={ui.panel}>
                    {entries.map((entry, index) => {
                        const Icon = copied === entry.title ? Check : entry.link ? Copy : Link;
                        return (
                            <View key={entry.memberId ?? "group"} style={[ui.row, index > 0 && ui.rowDivider]}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={entry.memberId === null ? entry.title : `Rename or remove ${entry.title}`}
                                    disabled={entry.memberId === null}
                                    style={ui.rowMain}
                                    onPress={() => startEdit(entry)}
                                >
                                    <Text style={ui.rowTitle}>{entry.title}</Text>
                                </Pressable>
                                <Pressable
                                    accessibilityRole="button"
                                    disabled={change.isPending}
                                    hitSlop={8}
                                    style={styles.linkButton}
                                    onPress={() => share(entry)}
                                >
                                    <Icon size={14} strokeWidth={1.5} color={colors.accent} />
                                    <Text style={ui.link}>
                                        {copied === entry.title ? "Copied" : entry.link ? "Copy link" : "Get link"}
                                    </Text>
                                </Pressable>
                                {entry.link && (
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={`Turn off the link for ${entry.title}`}
                                        disabled={change.isPending}
                                        hitSlop={10}
                                        onPress={() => change.mutate({ memberId: entry.memberId, on: false })}
                                    >
                                        <Trash2 size={15} strokeWidth={1.5} color={colors.danger} />
                                    </Pressable>
                                )}
                            </View>
                        );
                    })}
                </View>
            )}

            {friends.length > 0 ? (
                <Text style={ui.rowNote}>
                    {"A link opens the plan and shared documents without an account. A person's own link also shows what you shared only with them. Tap a name to rename or remove that person."}
                </Text>
            ) : (
                <Text style={ui.rowNote}>Just you so far.</Text>
            )}
            {error && !editing && !adding && <Text style={ui.error}>{error}</Text>}

            {editing && (
                <Sheet title="Rename or remove" onClose={() => setEditing(null)}>
                    <Field
                        label="Name"
                        maxLength={40}
                        autoFocus
                        autoCapitalize="words"
                        value={edited}
                        onChangeText={setEdited}
                        onSubmitEditing={() => saveName(editing)}
                    />
                    {error && <Text style={ui.error}>{error}</Text>}
                    {trip.members.find((member) => member.id === editing)?.joined && (
                        <View style={ui.form}>
                            <Text style={ui.rowNote}>
                                They joined with their own account. Removing access takes the trip off their list; what
                                they added stays.
                            </Text>
                            <Button
                                variant="secondary"
                                label={unlink.isPending ? "One moment…" : "Remove their access"}
                                disabled={unlink.isPending}
                                onPress={() => unlink.mutate(editing)}
                            />
                        </View>
                    )}
                    <SheetActions>
                        <Button
                            variant="danger"
                            label="Remove"
                            disabled={remove.isPending}
                            onPress={() => remove.mutate(editing, { onSuccess: () => setEditing(null) })}
                        />
                        <Button
                            style={ui.pairItem}
                            label={rename.isPending ? "One moment…" : "Save"}
                            disabled={!edited.trim() || rename.isPending}
                            onPress={() => saveName(editing)}
                        />
                    </SheetActions>
                </Sheet>
            )}

            {adding && (
                <Sheet title="Add a person" onClose={() => setAdding(false)}>
                    <Field
                        label="Name"
                        placeholder="Name"
                        maxLength={40}
                        autoFocus
                        autoCapitalize="words"
                        value={name}
                        onChangeText={setName}
                        onSubmitEditing={addPerson}
                    />
                    {error && <Text style={ui.error}>{error}</Text>}
                    <Button
                        label={add.isPending ? "One moment…" : "Add"}
                        disabled={!name.trim() || add.isPending}
                        onPress={addPerson}
                    />
                </Sheet>
            )}
        </FoldSection>
    );
}

const styles = StyleSheet.create({
    linkButton: { flexDirection: "row", alignItems: "center", gap: 5 },
});
