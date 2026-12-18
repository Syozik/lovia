import { signOut, useTrips } from "@lovia/api";
import { isoDay } from "@lovia/domain";
import { dayRange } from "@lovia/view";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, LogOut } from "lucide-react-native";
import type { ReactNode } from "react";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { selectTrip, useSelectedTrip } from "../selection";
import type { Colors } from "../theme";
import { radius, useStyles, useTheme } from "../theme";
import { makeUi, TAB_BAR_HEIGHT } from "../ui";

type Props = {
    tripName?: string | undefined;
    tabs?: boolean;
    children: ReactNode;
};

function TripSwitcher({ onClose }: { onClose: () => void }) {
    const { colors } = useTheme();
    const ui = useStyles(makeUi);
    const styles = useStyles(makeStyles);
    const insets = useSafeAreaInsets();
    const tripId = useSelectedTrip();
    const { data: all } = useTrips();
    const today = isoDay(new Date());
    const trips = (all ?? []).filter((trip) => trip.id === tripId || (!trip.archived && trip.endsOn >= today));

    function pick(id: string | null) {
        onClose();
        selectTrip(id);
    }

    return (
        <Modal transparent animationType="fade" onRequestClose={onClose}>
            <Pressable accessibilityLabel="Close" style={styles.scrim} onPress={onClose}>
                <View style={[styles.menu, { marginTop: insets.top + 44 }]}>
                    {trips.map((trip, index) => (
                        <Pressable
                            key={trip.id}
                            accessibilityRole="menuitem"
                            style={[ui.row, styles.item, index > 0 && ui.rowDivider]}
                            onPress={() => pick(trip.id)}
                        >
                            <View style={ui.rowMain}>
                                <Text style={ui.rowTitle}>{trip.name}</Text>
                                <Text style={ui.rowNote}>{dayRange(trip.startsOn, trip.endsOn)}</Text>
                            </View>
                            {trip.id === tripId && <Check size={15} strokeWidth={1.5} color={colors.accent} />}
                        </Pressable>
                    ))}
                    <Pressable accessibilityRole="menuitem" style={[ui.row, styles.item, ui.rowDivider]} onPress={() => pick(null)}>
                        <Text style={ui.link}>All trips</Text>
                    </Pressable>
                </View>
            </Pressable>
        </Modal>
    );
}

export function Screen({ tripName, tabs = false, children }: Props) {
    const { colors } = useTheme();
    const ui = useStyles(makeUi);
    const client = useQueryClient();
    const insets = useSafeAreaInsets();
    const [switching, setSwitching] = useState(false);

    async function leave() {
        await signOut();
        selectTrip(null);
        client.clear();
    }

    return (
        <SafeAreaView style={ui.fill} edges={["top"]}>
            <View style={ui.header}>
                <Pressable accessibilityRole="button" accessibilityLabel="All trips" onPress={() => selectTrip(null)}>
                    <Text style={ui.wordmark}>lovia</Text>
                </Pressable>
                {tripName !== undefined && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Switch trip"
                        style={ui.headerTrip}
                        onPress={() => setSwitching(true)}
                    >
                        <Text style={ui.headerTripText} numberOfLines={1}>
                            {tripName}
                        </Text>
                        <ChevronDown size={14} strokeWidth={1.5} color={colors.quiet} />
                    </Pressable>
                )}
                <View style={ui.spacer} />
                <Pressable accessibilityRole="button" accessibilityLabel="Sign out" hitSlop={10} onPress={() => void leave()}>
                    <LogOut size={17} strokeWidth={1.5} color={colors.accent} />
                </Pressable>
            </View>
            <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[ui.content, tabs && { paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 20 }]}
            >
                {children}
            </ScrollView>
            {switching && <TripSwitcher onClose={() => setSwitching(false)} />}
        </SafeAreaView>
    );
}

const makeStyles = (colors: Colors) =>
    StyleSheet.create({
        scrim: { flex: 1, backgroundColor: "rgba(0, 0, 0, 0.18)" },
        menu: {
            marginHorizontal: 20,
            borderRadius: radius.lg,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.divider,
            overflow: "hidden",
        },
        item: { paddingHorizontal: 16 },
    });
