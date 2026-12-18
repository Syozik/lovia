import { useTrip } from "@lovia/api";
import { isoDay, planByDay } from "@lovia/domain";
import { longDay, shortDay } from "@lovia/view";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button } from "../../components/Button";
import { Screen } from "../../components/Screen";
import { DocChip } from "../../sections/Today";
import { useTripId } from "../../selection";
import { useStyles } from "../../theme";
import { makeUi } from "../../ui";

export default function PlanScreen() {
    const ui = useStyles(makeUi);
    const router = useRouter();
    const tripId = useTripId();
    const { data: trip } = useTrip(tripId);
    const [picked, setPicked] = useState<string | null>(null);

    if (!trip) return <Screen tripName="…" tabs>{null}</Screen>;

    const days = planByDay(trip);
    const today = isoDay(new Date());
    const fallback = days.find((entry) => entry.day === today) ?? days.find((entry) => entry.items.length > 0);
    const day = picked ?? fallback?.day ?? trip.startsOn;
    const items = days.find((entry) => entry.day === day)?.items ?? [];

    return (
        <Screen tripName={trip.name} tabs>
            <View style={ui.hero}>
                <Text style={ui.kicker}>Plan</Text>
                <Text style={ui.screenTitle}>{longDay(day)}</Text>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={ui.chips}>
                {days.map((entry) => {
                    const active = entry.day === day;
                    return (
                        <Pressable
                            key={entry.day}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: active }}
                            style={[ui.chip, active && ui.chipActive]}
                            onPress={() => setPicked(entry.day)}
                        >
                            <Text style={[ui.chipText, active && ui.chipTextActive]}>{shortDay(entry.day)}</Text>
                            {entry.items.length > 0 && <Text style={ui.chipCount}>{entry.items.length}</Text>}
                        </Pressable>
                    );
                })}
            </ScrollView>

            {items.length > 0 ? (
                <View style={ui.panel}>
                    {items.map((item, index) => (
                        <View key={item.id} style={[ui.row, styles.slot, index > 0 && ui.rowDivider]}>
                            <Text style={ui.slotTime}>{item.time ?? "any time"}</Text>
                            <View style={[ui.dot, styles.dot, item.fixed && ui.dotFixed]} />
                            <View style={[ui.rowMain, styles.main]}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={`Edit ${item.name}`}
                                    onPress={() => router.push({ pathname: "/new-item", params: { kind: "plan", id: item.id } })}
                                >
                                    <Text style={ui.rowTitle}>{item.name}</Text>
                                    <Text style={ui.rowNote}>
                                        {[item.fixed ? "Booked" : "Can move", item.note].filter(Boolean).join(" · ")}
                                    </Text>
                                </Pressable>
                                <DocChip trip={trip} item={item} />
                            </View>
                        </View>
                    ))}
                </View>
            ) : (
                <View style={[ui.panel, ui.empty]}>
                    <Text style={ui.emptyText}>Nothing planned for {longDay(day)}.</Text>
                </View>
            )}

            {items.length > 0 && <Text style={ui.rowNote}>Tap a plan item to change or remove it.</Text>}

            <Button
                label={`Add to ${shortDay(day)}`}
                onPress={() => router.push({ pathname: "/new-item", params: { kind: "plan", day } })}
            />
        </Screen>
    );
}

const styles = StyleSheet.create({
    bleed: { marginHorizontal: -20, flexGrow: 0 },
    slot: { alignItems: "flex-start" },
    dot: { marginTop: 5 },
    main: { gap: 6 },
});
