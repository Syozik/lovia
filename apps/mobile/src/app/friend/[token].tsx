import { ApiError, useFriendTrip, useJoinTrip, useSession } from "@lovia/api";
import type { FriendTrip } from "@lovia/domain";
import { dayRange, list, yearOf } from "@lovia/view";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../../components/Button";
import { Choice } from "../../components/Choice";
import { friendly } from "../../format";
import { selectTrip } from "../../selection";
import { useStyles, useTheme } from "../../theme";
import { makeUi } from "../../ui";

const NEW = "new";

function Join({ token, trip }: { token: string; trip: FriendTrip }) {
    const ui = useStyles(makeUi);
    const router = useRouter();
    const session = useSession();
    const join = useJoinTrip(token);
    const [picked, setPicked] = useState<string>(trip.joinable[0]?.id ?? NEW);
    const personal = trip.youId !== null;
    const user = session.data?.user;

    if (!user) {
        return (
            <View style={[ui.panel, ui.form]}>
                <Text style={ui.rowTitle}>Join {trip.name}</Text>
                <Text style={ui.rowNote}>
                    With an account the trip sits in your own lovia, and you can add plans, documents and expenses.
                </Text>
                <Button label="Sign in or create an account" onPress={() => router.push("/sign-in")} />
            </View>
        );
    }

    function go() {
        join.mutate(personal || picked === NEW ? {} : { memberId: picked }, {
            onSuccess: (tripId) => {
                selectTrip(tripId);
                router.replace("/");
            },
        });
    }

    return (
        <View style={[ui.panel, ui.form]}>
            <Text style={ui.rowTitle}>{trip.claimed ? `Open ${trip.name}` : `Join ${trip.name}`}</Text>
            {personal ? (
                <Text style={ui.rowNote}>
                    {trip.claimed
                        ? "This link has been used to join. If that was you, open the trip."
                        : `You join as ${trip.you}, and the trip appears in your own lovia.`}
                </Text>
            ) : (
                <>
                    <Text style={ui.rowNote}>Which one are you?</Text>
                    <View style={ui.chipsWrap} accessibilityRole="radiogroup">
                        {trip.joinable.map((person) => (
                            <Choice
                                key={person.id}
                                label={person.name}
                                active={picked === person.id}
                                onPress={() => setPicked(person.id)}
                            />
                        ))}
                        <Choice
                            label={trip.joinable.length > 0 ? "I'm not on the list" : `Join as ${user.name}`}
                            active={picked === NEW}
                            onPress={() => setPicked(NEW)}
                        />
                    </View>
                </>
            )}
            <Button
                label={join.isPending ? "One moment…" : trip.claimed ? "Open the trip" : "Join"}
                disabled={join.isPending}
                onPress={go}
            />
            {join.error && <Text style={ui.error}>{friendly(join.error)}</Text>}
        </View>
    );
}

export default function FriendScreen() {
    const ui = useStyles(makeUi);
    const { colors } = useTheme();
    const router = useRouter();
    const { token } = useLocalSearchParams<{ token: string }>();
    const { data: trip, error, isPending } = useFriendTrip(token);

    if (isPending) {
        return (
            <View style={ui.centre}>
                <ActivityIndicator color={colors.accent} />
            </View>
        );
    }

    const others = trip ? trip.people.filter((person) => person !== trip.you && person !== trip.owner) : [];

    return (
        <SafeAreaView style={ui.fill}>
            <ScrollView contentContainerStyle={ui.content}>
                {trip ? (
                    <>
                        <View style={ui.hero}>
                            <Text style={ui.kicker}>
                                {dayRange(trip.startsOn, trip.endsOn)} {yearOf(trip.endsOn)}
                            </Text>
                            <Text style={ui.title}>{trip.name}</Text>
                            <Text style={ui.rowNote}>
                                {trip.you ? `Hi ${trip.you}. ` : ""}
                                {trip.owner} shared this trip with you
                                {others.length > 0 ? `. Also going: ${list(others)}.` : "."}
                            </Text>
                        </View>
                        <Join token={token} trip={trip} />
                    </>
                ) : (
                    <View style={[ui.panel, ui.empty]}>
                        <Text style={ui.emptyText}>
                            {error instanceof ApiError && error.status === 404
                                ? "This link no longer works. Ask whoever sent it for a new one."
                                : "The trip could not be loaded. Check your connection and try again."}
                        </Text>
                    </View>
                )}
                <Button variant="ghost" label="Back to my trips" onPress={() => router.replace("/")} />
            </ScrollView>
        </SafeAreaView>
    );
}
