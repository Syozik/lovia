import { useAddTrip } from "@lovia/api";
import { longDay } from "@lovia/view";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { pickDay } from "../components/pickers";
import { selectTrip } from "../selection";
import { useStyles } from "../theme";
import { makeUi } from "../ui";

export default function NewTripScreen() {
    const ui = useStyles(makeUi);
    const router = useRouter();
    const add = useAddTrip();
    const [name, setName] = useState("");
    const [startsOn, setStartsOn] = useState<string | null>(null);
    const [endsOn, setEndsOn] = useState<string | null>(null);
    const [people, setPeople] = useState("");
    const [budget, setBudget] = useState("");

    const amount = Number(budget.replace(",", "."));
    const badBudget = budget.trim() !== "" && (!Number.isFinite(amount) || amount < 0);
    const blocked = add.isPending || !name.trim() || !startsOn || !endsOn || endsOn < startsOn || badBudget;

    function submit() {
        if (blocked || !startsOn || !endsOn) return;
        add.mutate(
            {
                name: name.trim(),
                startsOn,
                endsOn,
                budget: budget.trim() ? Math.round(amount * 100) : null,
                members: people
                    .split(",")
                    .map((person) => person.trim())
                    .filter(Boolean),
            },
            {
                onSuccess: (trip) => {
                    selectTrip(trip.id);
                    router.dismissAll();
                    router.replace("/");
                },
            },
        );
    }

    function day(label: string, value: string | null, onPick: (next: string) => void, min?: string | null) {
        return (
            <View style={[ui.fieldGroup, ui.pairItem]}>
                <Text style={ui.label}>{label}</Text>
                <Pressable
                    accessibilityRole="button"
                    style={ui.pick}
                    onPress={() => pickDay(value ?? min ?? null, onPick, { min: min ?? undefined })}
                >
                    <Text style={[ui.pickText, !value && ui.pickPlaceholder]}>{value ? longDay(value) : "Pick a day"}</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <SafeAreaView style={ui.fill}>
            <ScrollView contentContainerStyle={[ui.content, ui.form]} keyboardShouldPersistTaps="handled">
                <Text style={ui.screenTitle}>Plan a new trip</Text>

                <Field label="Where to" placeholder="Lisbon" value={name} onChangeText={setName} autoFocus />

                <View style={ui.pair}>
                    {day("From", startsOn, (next) => {
                        setStartsOn(next);
                        if (!endsOn || endsOn < next) setEndsOn(next);
                    })}
                    {day("To", endsOn, setEndsOn, startsOn)}
                </View>

                <Field
                    label="Who else is going"
                    placeholder="Anna, Mark"
                    value={people}
                    onChangeText={setPeople}
                    autoCapitalize="words"
                    hint="Names separated by commas. Leave empty for a solo trip."
                />

                <Field
                    label="Budget in € (optional)"
                    placeholder="2400"
                    value={budget}
                    onChangeText={setBudget}
                    keyboardType="decimal-pad"
                    hint={badBudget ? "Enter the budget as a number." : undefined}
                />

                {add.error && <Text style={ui.error}>{add.error.message.replace(/^API \d+: /, "")}</Text>}

                <Button label={add.isPending ? "One moment…" : "Create trip"} disabled={blocked} onPress={submit} />
                <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
            </ScrollView>
        </SafeAreaView>
    );
}
