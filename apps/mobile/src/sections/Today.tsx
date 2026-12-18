import type { PlanItem, Trip } from "@lovia/domain";
import { SlotMark } from "../components/SlotMark";
import { useRouter } from "expo-router";
import { FileText } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "../components/Button";
import type { Colors } from "../theme";
import { useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

type Props = { trip: Trip; today: string; now: string };

export function DocChip({ trip, item }: { trip: Trip; item: PlanItem }) {
    const ui = useStyles(makeUi);
    const styles = useStyles(makeStyles);
    const { colors } = useTheme();
    const router = useRouter();
    const document = trip.documents.find((entry) => entry.id === item.documentId);
    if (!document) return null;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${document.name}`}
            style={styles.chip}
            onPress={() => router.push({ pathname: "/document", params: { id: document.id } })}
        >
            <FileText size={13} strokeWidth={1.5} color={colors.accentInk} />
            <Text style={[ui.rowNote, styles.chipText]} numberOfLines={1}>
                {document.name}
            </Text>
        </Pressable>
    );
}

export function TodayPanel({ trip, today, now }: Props) {
    const ui = useStyles(makeUi);
    const styles = useStyles(makeStyles);
    const router = useRouter();
    const items = trip.plan
        .filter((item) => item.day === today)
        .sort((a, b) => (a.time ?? "99:99").localeCompare(b.time ?? "99:99"));
    const next = items.find((item) => item.time !== null && item.time >= now) ?? items.find((item) => item.time === null);

    if (items.length === 0) {
        return (
            <View style={[ui.panel, ui.empty]}>
                <Text style={ui.emptyText}>Nothing planned for today.</Text>
                <Button label="Add something" onPress={() => router.push({ pathname: "/new-item", params: { kind: "plan", day: today } })} />
            </View>
        );
    }

    return (
        <View style={ui.panel}>
            {items.map((item, index) => {
                const past = item.time !== null && item.time < now && item !== next;
                return (
                    <View key={item.id} style={[ui.row, styles.slot, index > 0 && ui.rowDivider, past && styles.past]}>
                        <Text style={ui.slotTime}>{item.time ?? "any time"}</Text>
                        <SlotMark fixed={item.fixed} />
                        <View style={[ui.rowMain, styles.main]}>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => router.push({ pathname: "/new-item", params: { kind: "plan", id: item.id } })}
                            >
                                <Text style={ui.rowTitle}>{item.name}</Text>
                                {item === next || item.note ? (
                                    <Text style={item === next ? ui.accentNote : ui.rowNote}>
                                        {[item === next ? "Up next" : "", item.note].filter(Boolean).join(" · ")}
                                    </Text>
                                ) : null}
                            </Pressable>
                            <DocChip trip={trip} item={item} />
                        </View>
                    </View>
                );
            })}
        </View>
    );
}

const makeStyles = (colors: Colors) =>
    StyleSheet.create({
        slot: { alignItems: "flex-start" },
        dot: { marginTop: 5 },
        main: { gap: 6 },
        past: { opacity: 0.55 },
        chip: {
            flexDirection: "row",
            alignItems: "center",
            alignSelf: "flex-start",
            gap: 5,
            maxWidth: "100%",
            paddingHorizontal: 9,
            paddingVertical: 4,
            borderRadius: 6,
            backgroundColor: colors.accentSoft,
        },
        chipText: { color: colors.accentInk, flexShrink: 1 },
    });
