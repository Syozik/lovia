import { useTrip, useUpdateTrip } from "@lovia/api";
import type { Stay, Trip } from "@lovia/domain";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { friendly } from "../format";
import { useSelectedTrip } from "../selection";
import { useStyles } from "../theme";
import { makeUi } from "../ui";

const EMPTY: Stay = { place: "", address: "", checkIn: "", checkOut: "", wifi: "", doorCode: "", notes: "" };

const FIELDS: { key: keyof Stay; label: string; placeholder: string; max: number }[] = [
    { key: "place", label: "Place", placeholder: "Alfama flat", max: 80 },
    { key: "address", label: "Address", placeholder: "Rua dos Remédios 12, Lisbon", max: 200 },
    { key: "checkIn", label: "Check-in", placeholder: "Fri from 15:00", max: 40 },
    { key: "checkOut", label: "Check-out", placeholder: "Wed by 11:00", max: 40 },
    { key: "wifi", label: "Wifi", placeholder: "Network and password", max: 120 },
    { key: "doorCode", label: "Door code", placeholder: "Or where the key is", max: 60 },
];

function StayForm({ trip, onDone }: { trip: Trip; onDone: () => void }) {
    const ui = useStyles(makeUi);
    const update = useUpdateTrip(trip.id);
    const [stay, setStay] = useState<Stay>(trip.stay ?? EMPTY);
    const blank = Object.values(stay).every((value) => !value.trim());

    return (
        <>
            {FIELDS.map((field) => (
                <Field
                    key={field.key}
                    label={field.label}
                    placeholder={field.placeholder}
                    maxLength={field.max}
                    value={stay[field.key]}
                    onChangeText={(value) => setStay({ ...stay, [field.key]: value })}
                />
            ))}
            <Field
                label="Notes"
                placeholder="Host's number, where to park, bin day"
                maxLength={500}
                multiline
                value={stay.notes}
                onChangeText={(notes) => setStay({ ...stay, notes })}
            />
            <Text style={ui.rowNote}>Anyone with a link to this trip sees these details.</Text>
            {update.error && <Text style={ui.error}>{friendly(update.error)}</Text>}
            <Button
                label={update.isPending ? "One moment…" : "Save"}
                disabled={update.isPending}
                onPress={() => update.mutate({ stay: blank ? null : stay }, { onSuccess: onDone })}
            />
        </>
    );
}

export default function StayScreen() {
    const ui = useStyles(makeUi);
    const router = useRouter();
    const { data: trip } = useTrip(useSelectedTrip() ?? null);
    const done = () => router.back();

    return (
        <SafeAreaView style={ui.fill}>
            <ScrollView contentContainerStyle={[ui.content, ui.form]} keyboardShouldPersistTaps="handled">
                <Text style={ui.screenTitle}>Where you are staying</Text>
                {trip && <StayForm trip={trip} onDone={done} />}
                <Button variant="ghost" label="Cancel" onPress={done} />
            </ScrollView>
        </SafeAreaView>
    );
}
