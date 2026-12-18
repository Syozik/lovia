import { useTrips } from "@lovia/api";
import { isoDay } from "@lovia/domain";
import type { TripSummary } from "@lovia/domain";
import { dayRange, plural, whenLabel, yearOf } from "@lovia/view";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AppUpdate } from "../components/AppUpdate";
import { Button } from "../components/Button";
import { Screen } from "../components/Screen";
import { selectTrip } from "../selection";
import { useStyles } from "../theme";
import { makeUi } from "../ui";

export default function TripsScreen() {
    const ui = useStyles(makeUi);
    const router = useRouter();
    const { data: trips, isPending, error } = useTrips();
    const today = isoDay(new Date());
    const [showArchived, setShowArchived] = useState(false);
    const live = (trips ?? []).filter((trip) => !trip.archived);
    const archived = (trips ?? []).filter((trip) => trip.archived).reverse();
    const upcoming = live.filter((trip) => trip.endsOn >= today);
    const past = live.filter((trip) => trip.endsOn < today).reverse();

    function open(id: string) {
        selectTrip(id);
        router.replace("/");
    }

    function card(trip: TripSummary) {
        const others = trip.memberNames.length - 1;
        return (
            <Pressable key={trip.id} accessibilityRole="button" style={ui.panel} onPress={() => open(trip.id)}>
                <Text style={[ui.kicker, ui.kickerAccent]}>{trip.archived ? "archived" : whenLabel(trip, today)}</Text>
                <Text style={ui.panelTitle}>{trip.name}</Text>
                <Text style={ui.rowNote}>
                    {dayRange(trip.startsOn, trip.endsOn)} {yearOf(trip.endsOn)}
                    {others > 0 ? ` · you and ${plural(others, "other")}` : ""}
                </Text>
                <Text style={ui.rowNote}>
                    {plural(trip.planCount, "plan item")} · {trip.todoDone} of {trip.todoCount} to-dos done
                </Text>
            </Pressable>
        );
    }

    return (
        <Screen>
            <Text style={ui.screenTitle}>Your trips</Text>

            {error && <Text style={ui.emptyText}>Your trips could not be loaded. Check your connection.</Text>}

            {!isPending && !error && trips?.length === 0 && (
                <View style={[ui.panel, ui.empty]}>
                    <Text style={ui.emptyText}>No trips yet. Start with where you are going and when.</Text>
                </View>
            )}

            {upcoming.length > 0 && (
                <View style={ui.section}>
                    <Text style={ui.kicker}>Upcoming</Text>
                    {upcoming.map(card)}
                </View>
            )}

            {past.length > 0 && (
                <View style={ui.section}>
                    <Text style={ui.kicker}>Past</Text>
                    {past.map(card)}
                </View>
            )}

            {archived.length > 0 && (
                <View style={ui.section}>
                    <View style={ui.sectionHead}>
                        <Text style={ui.kicker}>Archived</Text>
                        <Text style={ui.link} onPress={() => setShowArchived(!showArchived)}>
                            {showArchived ? "Hide" : `Show ${archived.length}`}
                        </Text>
                    </View>
                    {showArchived && archived.map(card)}
                </View>
            )}

            <Button label="Plan a new trip" onPress={() => router.push("/new-trip")} />
            <AppUpdate />
        </Screen>
    );
}
