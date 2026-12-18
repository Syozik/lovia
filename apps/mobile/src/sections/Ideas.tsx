import { useAddOption, useCloseIdea, useDeleteIdea, useVote } from "@lovia/api";
import { FoldSection } from "../components/FoldSection";
import type { Trip } from "@lovia/domain";
import { list } from "@lovia/view";
import { useRouter } from "expo-router";
import { Check, Plus, Square, SquareCheck, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { Sheet } from "../components/Sheet";
import { friendly } from "../format";
import type { Colors } from "../theme";
import { radius, useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

export function IdeasSection({ trip }: { trip: Trip }) {
    const ui = useStyles(makeUi);
    const styles = useStyles(makeStyles);
    const { colors } = useTheme();
    const router = useRouter();
    const vote = useVote(trip.id);
    const close = useCloseIdea(trip.id);
    const remove = useDeleteIdea(trip.id);
    const option = useAddOption(trip.id);
    const [addingTo, setAddingTo] = useState<string | null>(null);
    const [label, setLabel] = useState("");
    const owner = trip.role === "owner";
    const me = trip.members.find((member) => member.isMe)?.id ?? null;
    const error = friendly(vote.error) ?? friendly(close.error) ?? friendly(remove.error);
    const addOption = () => {
        if (!addingTo || !label.trim()) return;
        option.mutate(
            { ideaId: addingTo, label: label.trim() },
            {
                onSuccess: () => {
                    setAddingTo(null);
                    setLabel("");
                },
            },
        );
    };
    const nameOf = (id: string) => (id === me ? "you" : (trip.members.find((person) => person.id === id)?.name ?? "someone"));

    return (
        <FoldSection
            id="ideas"
            empty={trip.ideas.length === 0}
            label="Ideas"
            action={
                <>
                <Text style={ui.link} onPress={() => router.push("/new-idea")}>
                    Ask the group
                </Text>
                </>
            }
        >

            {trip.ideas.length === 0 && (
                <View style={[ui.panel, ui.empty]}>
                    <Text style={ui.emptyText}>
                        Nothing to decide yet. Ask about dates, a day trip or a booking and everyone votes from their link.
                    </Text>
                </View>
            )}

            {trip.ideas.map((idea) => {
                const voted = new Set(idea.options.flatMap((option) => option.votes));
                const waiting = trip.members.filter((person) => !voted.has(person.id)).map((person) => nameOf(person.id));
                const most = Math.max(0, ...idea.options.map((choice) => choice.votes.length));
                const winners = most > 0 ? idea.options.filter((choice) => choice.votes.length === most) : [];
                const Mark = idea.multi ? SquareCheck : Check;
                return (
                    <View key={idea.id} style={[ui.panel, styles.idea]}>
                        <View style={styles.head}>
                            <View style={ui.rowMain}>
                                <Text style={ui.rowTitle}>{idea.title}</Text>
                                {(idea.note !== "" || (idea.multi && !idea.closed)) && (
                                    <Text style={ui.rowNote}>
                                        {[idea.note, idea.multi && !idea.closed ? "Pick all that work for you" : ""]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </Text>
                                )}
                            </View>
                            {owner && (
                            <Text
                                style={ui.link}
                                disabled={close.isPending}
                                onPress={() => close.mutate({ ideaId: idea.id, closed: !idea.closed })}
                            >
                                {idea.closed ? "Reopen" : "Close"}
                            </Text>
                            )}
                            {owner && (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Remove ${idea.title}`}
                                disabled={remove.isPending}
                                hitSlop={10}
                                onPress={() => remove.mutate(idea.id)}
                            >
                                <X size={15} strokeWidth={1.5} color={colors.subtle} />
                            </Pressable>
                            )}
                        </View>
                        {idea.options.map((option) => {
                            const mine = me !== null && option.votes.includes(me);
                            const leading = idea.closed && winners.includes(option);
                            return (
                                <Pressable
                                    key={option.id}
                                    accessibilityRole="checkbox"
                                    accessibilityState={{ checked: mine }}
                                    disabled={idea.closed}
                                    style={[styles.option, (mine || leading) && styles.optionOn]}
                                    onPress={() =>
                                        vote.mutate(
                                            idea.multi
                                                ? { ideaId: idea.id, optionId: option.id, on: !mine }
                                                : { ideaId: idea.id, optionId: mine ? null : option.id },
                                        )
                                    }
                                >
                                    <View style={styles.optionLabel}>
                                        {mine && <Mark size={14} strokeWidth={2} color={colors.accentInk} />}
                                        {!mine && idea.multi && !idea.closed && (
                                            <Square size={14} strokeWidth={1.5} color={colors.subtle} />
                                        )}
                                        <Text style={[ui.rowTitle, (mine || leading) && styles.optionText]}>{option.label}</Text>
                                    </View>
                                    <Text style={ui.rowNote}>
                                        {option.votes.length === 0
                                            ? "nobody yet"
                                            : `${idea.multi ? `${option.votes.length} · ` : ""}${list(option.votes.map(nameOf))}`}
                                    </Text>
                                </Pressable>
                            );
                        })}
                        {!idea.closed && idea.options.length < 8 && (
                            <Pressable accessibilityRole="button" style={styles.add} onPress={() => setAddingTo(idea.id)}>
                                <Plus size={13} strokeWidth={1.5} color={colors.accent} />
                                <Text style={ui.link}>Add an option</Text>
                            </Pressable>
                        )}
                        <Text style={ui.rowNote}>
                            {idea.closed
                                ? winners.length === 0
                                    ? "Closed without votes"
                                    : winners.length === 1
                                      ? `Decided: ${winners[0]?.label}`
                                      : `Tied: ${list(winners.map((choice) => choice.label))}`
                                : waiting.length === 0
                                  ? "Everyone has answered"
                                  : `Waiting for ${list(waiting)}`}
                        </Text>
                        {idea.closed &&
                            winners.map((choice) => (
                                <Button
                                    key={choice.id}
                                    variant="secondary"
                                    label={winners.length === 1 ? "Add to plan" : `Add ${choice.label} to plan`}
                                    onPress={() => router.push({ pathname: "/new-item", params: { kind: "plan", name: choice.label } })}
                                />
                            ))}
                    </View>
                );
            })}

            {error && !addingTo && <Text style={ui.error}>{error}</Text>}

            {addingTo && (
                <Sheet title="Add an option" onClose={() => setAddingTo(null)}>
                    <Field
                        label="Option"
                        placeholder="Another option"
                        maxLength={60}
                        autoFocus
                        value={label}
                        onChangeText={setLabel}
                        onSubmitEditing={addOption}
                    />
                    {option.error && <Text style={ui.error}>{friendly(option.error)}</Text>}
                    <Button
                        label={option.isPending ? "One moment…" : "Add"}
                        disabled={!label.trim() || option.isPending}
                        onPress={addOption}
                    />
                </Sheet>
            )}
        </FoldSection>
    );
}

const makeStyles = (colors: Colors) =>
    StyleSheet.create({
        idea: { gap: 8 },
        head: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
        option: {
            paddingHorizontal: 12,
            paddingVertical: 9,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.divider,
            gap: 2,
        },
        optionOn: { borderColor: "transparent", backgroundColor: colors.accentSoft },
        add: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
        optionLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
        optionText: { color: colors.accentInk },
    });
