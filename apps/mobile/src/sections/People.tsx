import { useAddMember, useMemberLink, useRemoveMember, useRenameMember } from "@lovia/api";
import type { Trip } from "@lovia/domain";
import * as Clipboard from "expo-clipboard";
import { Check, Copy, Link, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Button } from "../components/Button";
import { makeFieldStyles } from "../components/Field";
import { friendUrl } from "../config";
import { friendly } from "../format";
import { useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

type Entry = { memberId: string | null; title: string; link: string | null };

export function PeopleSection({ trip }: { trip: Trip }) {
    const ui = useStyles(makeUi);
    const field = useStyles(makeFieldStyles);
    const { colors } = useTheme();
    const change = useMemberLink(trip.id);
    const add = useAddMember(trip.id);
    const rename = useRenameMember(trip.id);
    const remove = useRemoveMember(trip.id);
    const [copied, setCopied] = useState<string | null>(null);
    const [adding, setAdding] = useState(false);
    const [name, setName] = useState("");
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
        <View style={ui.section}>
            <View style={ui.sectionHead}>
                <Text style={[ui.kicker, ui.kickerAccent]}>People</Text>
                {!adding && (
                    <Text style={ui.link} onPress={() => setAdding(true)}>
                        Add a person
                    </Text>
                )}
            </View>

            {(entries.length > 0 || adding) && (
                <View style={ui.panel}>
                    {entries.map((entry, index) => {
                        const Icon = copied === entry.title ? Check : entry.link ? Copy : Link;
                        if (entry.memberId !== null && editing === entry.memberId) {
                            const memberId = entry.memberId;
                            return (
                                <View key={memberId} style={[styles.edit, index > 0 && ui.rowDivider]}>
                                    <TextInput
                                        accessibilityLabel={`Name of ${entry.title}`}
                                        style={field.input}
                                        placeholderTextColor={colors.subtle}
                                        maxLength={40}
                                        autoFocus
                                        value={edited}
                                        onChangeText={setEdited}
                                        onSubmitEditing={() => saveName(memberId)}
                                    />
                                    <View style={ui.pair}>
                                        <Button
                                            style={[ui.pairItem, styles.small]}
                                            variant="secondary"
                                            label="Save"
                                            disabled={!edited.trim() || rename.isPending}
                                            onPress={() => saveName(memberId)}
                                        />
                                        <Button
                                            style={[ui.pairItem, styles.small]}
                                            variant="danger"
                                            label="Remove"
                                            disabled={remove.isPending}
                                            onPress={() => remove.mutate(memberId, { onSuccess: () => setEditing(null) })}
                                        />
                                        <Button style={styles.small} variant="ghost" label="Cancel" onPress={() => setEditing(null)} />
                                    </View>
                                </View>
                            );
                        }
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
                                        <X size={15} strokeWidth={1.5} color={colors.subtle} />
                                    </Pressable>
                                )}
                            </View>
                        );
                    })}
                    {adding && (
                        <View style={[styles.edit, entries.length > 0 && ui.rowDivider]}>
                            <TextInput
                                accessibilityLabel="Name of the person to add"
                                style={field.input}
                                placeholder="Name"
                                placeholderTextColor={colors.subtle}
                                maxLength={40}
                                autoFocus
                                autoCapitalize="words"
                                value={name}
                                onChangeText={setName}
                                onSubmitEditing={addPerson}
                            />
                            <View style={ui.pair}>
                                <Button
                                    style={[ui.pairItem, styles.small]}
                                    variant="secondary"
                                    label="Add"
                                    disabled={!name.trim() || add.isPending}
                                    onPress={addPerson}
                                />
                                <Button style={styles.small} variant="ghost" label="Cancel" onPress={() => setAdding(false)} />
                            </View>
                        </View>
                    )}
                </View>
            )}

            {friends.length > 0 ? (
                <Text style={ui.rowNote}>
                    {"A link opens the plan and shared documents without an account. A person's own link also shows what you shared only with them. Tap a name to rename or remove that person."}
                </Text>
            ) : (
                !adding && <Text style={ui.rowNote}>Just you so far.</Text>
            )}
            {error && <Text style={ui.error}>{error}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    edit: { gap: 8, paddingVertical: 10 },
    small: { minHeight: 36, paddingHorizontal: 12 },
    linkButton: { flexDirection: "row", alignItems: "center", gap: 5 },
});
