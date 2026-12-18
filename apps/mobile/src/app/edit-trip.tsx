import { useTrip, useUpdateTrip } from "@lovia/api";
import type { Trip } from "@lovia/domain";
import { longDay } from "@lovia/view";
import { useRouter } from "expo-router";
import { useState } from "react";
import {Pressable, Text, View } from "react-native";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { pickDay } from "../components/pickers";
import { amountText, friendly, parseAmount } from "../format";
import { useSelectedTrip } from "../selection";
import { useStyles } from "../theme";
import { makeUi } from "../ui";
import { SheetScreen } from "../components/Sheet";

function TripForm({ trip, onDone }: { trip: Trip; onDone: () => void }) {
    const ui = useStyles(makeUi);
    const update = useUpdateTrip(trip.id);
    const [name, setName] = useState(trip.name);
    const [startsOn, setStartsOn] = useState(trip.startsOn);
    const [endsOn, setEndsOn] = useState(trip.endsOn);
    const [budget, setBudget] = useState(trip.budget === null ? "" : amountText(trip.budget));
    const cents = parseAmount(budget);
    const badBudget = budget.trim() !== "" && cents === null;
    const backwards = endsOn < startsOn;
    const blocked = update.isPending || !name.trim() || backwards || badBudget;

    function day(label: string, value: string, onPick: (next: string) => void, min?: string) {
        return (
            <View style={[ui.fieldGroup, ui.pairItem]}>
                <Text style={ui.label}>{label}</Text>
                <Pressable accessibilityRole="button" style={ui.pick} onPress={() => pickDay(value, onPick, { min })}>
                    <Text style={ui.pickText}>{longDay(value)}</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <>
            <Field label="Where to" maxLength={80} value={name} onChangeText={setName} />
            <View style={ui.pair}>
                {day("From", startsOn, (next) => {
                    setStartsOn(next);
                    if (endsOn < next) setEndsOn(next);
                })}
                {day("To", endsOn, setEndsOn, startsOn)}
            </View>
            {backwards && <Text style={ui.error}>The trip ends before it starts.</Text>}
            <Field
                label="Budget, € (optional)"
                placeholder="No budget"
                value={budget}
                onChangeText={setBudget}
                keyboardType="decimal-pad"
                hint={badBudget ? "Enter the budget as a number above zero, or leave it empty." : undefined}
            />
            {update.error && <Text style={ui.error}>{friendly(update.error)}</Text>}
            <Button
                label={update.isPending ? "One moment…" : "Save"}
                disabled={blocked}
                onPress={() => update.mutate({ name: name.trim(), startsOn, endsOn, budget: cents }, { onSuccess: onDone })}
            />
        </>
    );
}

export default function EditTripScreen() {
    const router = useRouter();
    const { data: trip } = useTrip(useSelectedTrip() ?? null);
    const done = () => router.back();

    return (
        <SheetScreen title="Trip details">
                {trip && <TripForm trip={trip} onDone={done} />}
            </SheetScreen>
    );
}
