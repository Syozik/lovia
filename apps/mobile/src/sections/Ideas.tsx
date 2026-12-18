import { useCloseIdea, useDeleteIdea, useVote } from "@lovia/api";
import { FoldSection } from "../components/FoldSection";
import type { Trip } from "@lovia/domain";
import { list } from "@lovia/view";
import { useRouter } from "expo-router";
import { Check, X } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
    const me = trip.members.find((member) => member.isMe)?.id ?? null;
    const error = friendly(vote.error) ?? friendly(close.error) ?? friendly(remove.error);
    const nameOf = (id: string) => (id === me ? "you" : (trip.members.find((person) => person.id === id)?.name ?? "someone"));

    return (
        <FoldSection
            id="ideas"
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
                const most = Math.max(0, ...idea.options.map((option) => option.votes.length));
                return (
                    <View key={idea.id} style={[ui.panel, styles.idea]}>
                        <View style={styles.head}>
                            <View style={ui.rowMain}>
                                <Text style={ui.rowTitle}>{idea.title}</Text>
                                {idea.note !== "" && <Text style={ui.rowNote}>{idea.note}</Text>}
                            </View>
                            <Text
                                style={ui.link}
                                disabled={close.isPending}
                                onPress={() => close.mutate({ ideaId: idea.id, closed: !idea.closed })}
                            >
                                {idea.closed ? "Reopen" : "Close"}
                            </Text>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Remove ${idea.title}`}
                                disabled={remove.isPending}
                                hitSlop={10}
                                onPress={() => remove.mutate(idea.id)}
                            >
                                <X size={15} strokeWidth={1.5} color={colors.subtle} />
                            </Pressable>
                        </View>
                        {idea.options.map((option) => {
                            const mine = me !== null && option.votes.includes(me);
                            const leading = idea.closed && most > 0 && option.votes.length === most;
                            return (
                                <Pressable
                                    key={option.id}
                                    accessibilityRole="checkbox"
                                    accessibilityState={{ checked: mine }}
                                    disabled={vote.isPending || idea.closed}
                                    style={[styles.option, (mine || leading) && styles.optionOn]}
                                    onPress={() => vote.mutate({ ideaId: idea.id, optionId: mine ? null : option.id })}
                                >
                                    <View style={styles.optionLabel}>
                                        {mine && <Check size={14} strokeWidth={2} color={colors.accentInk} />}
                                        <Text style={[ui.rowTitle, (mine || leading) && styles.optionText]}>{option.label}</Text>
                                    </View>
                                    <Text style={ui.rowNote}>
                                        {option.votes.length === 0 ? "nobody yet" : list(option.votes.map(nameOf))}
                                    </Text>
                                </Pressable>
                            );
                        })}
                        <Text style={ui.rowNote}>
                            {idea.closed ? "Decided" : waiting.length === 0 ? "Everyone has answered" : `Waiting for ${list(waiting)}`}
                        </Text>
                    </View>
                );
            })}

            {error && <Text style={ui.error}>{error}</Text>}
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
        optionLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
        optionText: { color: colors.accentInk },
    });
