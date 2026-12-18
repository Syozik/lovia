import { ApiError, useToggleTodo, useTrip } from "@lovia/api";
import { FoldSection } from "../../components/FoldSection";
import { clockTime, isoDay, nextUp, openTodos, todoProgress, tripPhase } from "@lovia/domain";
import type { Todo } from "@lovia/domain";
import { countdown, dayRange, longDay, people, plural, todoNote, yearOf } from "@lovia/view";
import { useRouter } from "expo-router";
import { Check } from "lucide-react-native";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "../../components/Button";
import { Screen } from "../../components/Screen";
import { IdeasSection } from "../../sections/Ideas";
import { PeopleSection } from "../../sections/People";
import { StaySection } from "../../sections/Stay";
import { DocChip, TodayPanel } from "../../sections/Today";
import { TripActions } from "../../sections/TripActions";
import { selectTrip, useTripId } from "../../selection";
import type { Colors } from "../../theme";
import { useStyles, useTheme } from "../../theme";
import { makeUi } from "../../ui";

export default function TripScreen() {
    const { colors } = useTheme();
    const ui = useStyles(makeUi);
    const styles = useStyles(makeStyles);
    const router = useRouter();
    const tripId = useTripId();
    const { data: trip, error } = useTrip(tripId);
    const toggle = useToggleTodo(tripId);
    const missing = error instanceof ApiError && error.status === 404;

    useEffect(() => {
        if (missing) selectTrip(null);
    }, [missing]);

    if (!trip) {
        return (
            <Screen tripName="…" tabs>
                {error && !missing && <Text style={ui.emptyText}>This trip could not be loaded. Check your connection.</Text>}
            </Screen>
        );
    }

    const now = new Date();
    const today = isoDay(now);
    const during = tripPhase(trip, today) === "during";
    const count = countdown(trip, today);
    const next = nextUp(trip, today, clockTime(now));
    const progress = todoProgress(trip.todos);
    const open = openTodos(trip.todos);
    const due = open.filter((todo) => todo.due !== null && todo.due <= today);
    const todos = [...open, ...trip.todos.filter((todo) => todo.done)];

    function todoRow(todo: Todo, index: number) {
        const overdue = !todo.done && todo.due !== null && todo.due < today;
        return (
            <View key={todo.id} style={[ui.row, index > 0 && ui.rowDivider]}>
                <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={todo.name}
                    accessibilityState={{ checked: todo.done }}
                    hitSlop={10}
                    onPress={() => toggle.mutate({ todoId: todo.id, done: !todo.done })}
                >
                    <View style={[ui.check, todo.done && ui.checkOn]}>
                        {todo.done && <Check size={13} strokeWidth={2.5} color={colors.onAccent} />}
                    </View>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${todo.name}`}
                    style={ui.rowMain}
                    onPress={() => router.push({ pathname: "/new-item", params: { kind: "todo", id: todo.id } })}
                >
                    <Text style={[ui.rowTitle, todo.done && ui.rowTitleDone]}>{todo.name}</Text>
                    <Text style={overdue ? ui.error : ui.rowNote}>
                        {todoNote(todo, trip?.members ?? [])}
                        {overdue ? " · overdue" : ""}
                    </Text>
                </Pressable>
            </View>
        );
    }

    return (
        <Screen tripName={trip.name} tabs>
            <View style={ui.hero}>
                <View style={ui.sectionHead}>
                    <Text style={ui.kicker}>
                        {dayRange(trip.startsOn, trip.endsOn)} {yearOf(trip.endsOn)}
                    </Text>
                    {trip.role === "owner" && (
                        <Text style={ui.link} onPress={() => router.push("/edit-trip")}>
                            Edit
                        </Text>
                    )}
                </View>
                <Text style={ui.title}>{trip.name}</Text>
                <View style={ui.figureRow}>
                    <Text style={ui.figure}>{count.figure}</Text>
                    <Text style={ui.quiet}>{count.unit}</Text>
                </View>
                <Text style={ui.quiet}>{people(trip.members)}</Text>
            </View>

            {during ? (
                <>
                    <FoldSection
                        id="today"
                        label={<>Today · {longDay(today)}</>}
                        action={
                            <>
                            <Text style={ui.link} onPress={() => router.navigate("/plan")}>
                                Whole plan
                            </Text>
                            </>
                        }
                    >
                        <TodayPanel trip={trip} today={today} now={clockTime(now)} />
                    </FoldSection>
                    {due.length > 0 && (
                        <FoldSection id="due" label="Due today or overdue">
                            <View style={ui.panel}>{due.map(todoRow)}</View>
                        </FoldSection>
                    )}
                </>
            ) : (
                <FoldSection
                    id="next"
                    empty={!next}
                    label="Next up"
                    action={
                        <>
                        <Text style={ui.link} onPress={() => router.navigate("/plan")}>
                            {plural(trip.plan.length, "plan item")}
                        </Text>
                        </>
                    }
                >
                    {next ? (
                        <View style={[ui.panel, styles.next]}>
                            <Pressable accessibilityRole="button" onPress={() => router.navigate("/plan")}>
                                <Text style={ui.accentNote}>
                                    {longDay(next.day)}
                                    {next.time ? ` · ${next.time}` : ""}
                                </Text>
                                <Text style={ui.panelTitle}>{next.name}</Text>
                                {next.note !== "" && <Text style={ui.rowNote}>{next.note}</Text>}
                            </Pressable>
                            <DocChip trip={trip} item={next} />
                        </View>
                    ) : (
                        <View style={[ui.panel, ui.empty]}>
                            <Text style={ui.emptyText}>Nothing planned yet.</Text>
                            <Button
                                label="Add the first plan item"
                                onPress={() => router.push({ pathname: "/new-item", params: { kind: "plan" } })}
                            />
                        </View>
                    )}
                </FoldSection>
            )}

            <FoldSection
                id="todo"
                empty={trip.todos.length === 0}
                label="To do"
                action={
                    <>
                    <Text style={ui.link} onPress={() => router.push({ pathname: "/new-item", params: { kind: "todo" } })}>
                        Add a to-do
                    </Text>
                    </>
                }
            >
                {progress.total > 0 ? (
                    <View style={ui.panel}>
                        <Text style={ui.quiet}>
                            {progress.done} of {progress.total} done
                        </Text>
                        <View style={styles.track}>
                            <View style={[styles.bar, { width: `${(progress.done / progress.total) * 100}%` }]} />
                        </View>
                        {todos.map(todoRow)}
                    </View>
                ) : (
                    <View style={[ui.panel, ui.empty]}>
                        <Text style={ui.emptyText}>No to-dos yet. Tickets to buy, things to pack, who brings what.</Text>
                    </View>
                )}
            </FoldSection>

            <StaySection trip={trip} />

            <IdeasSection trip={trip} />

            <PeopleSection trip={trip} />

            <TripActions trip={trip} />
        </Screen>
    );
}

const makeStyles = (colors: Colors) =>
    StyleSheet.create({
        track: { height: 4, marginTop: 8, marginBottom: 4, borderRadius: 2, overflow: "hidden", backgroundColor: colors.chip },
        bar: { height: 4, borderRadius: 2, backgroundColor: colors.accent },
        next: { gap: 8 },
    });
