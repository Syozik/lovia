import { useAddIdea } from "@lovia/api";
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

function IdeaForm({ tripId, onDone }: { tripId: string; onDone: () => void }) {
    const ui = useStyles(makeUi);
    const add = useAddIdea(tripId);
    const [title, setTitle] = useState("");
    const [note, setNote] = useState("");
    const [options, setOptions] = useState("");
    const choices = options
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    const blocked = add.isPending || !title.trim() || choices.length === 1 || choices.length > 6;

    return (
        <>
            <Field
                label="What are you deciding"
                placeholder="Day trip to Sintra?"
                maxLength={80}
                autoFocus
                value={title}
                onChangeText={setTitle}
            />
            <Field label="Details (optional)" placeholder="€ 35 each, leaves at 9:00" maxLength={200} value={note} onChangeText={setNote} />
            <Field
                label="Options, one per line"
                placeholder="Leave empty for Yes / No"
                multiline
                value={options}
                onChangeText={setOptions}
            />
            {choices.length === 1 && <Text style={ui.error}>Add a second option, or leave it empty for Yes / No.</Text>}
            {choices.length > 6 && <Text style={ui.error}>Six options at most.</Text>}
            {add.error && <Text style={ui.error}>{friendly(add.error)}</Text>}
            <Button
                label={add.isPending ? "One moment…" : "Ask"}
                disabled={blocked}
                onPress={() => add.mutate({ title: title.trim(), note: note.trim(), options: choices }, { onSuccess: onDone })}
            />
        </>
    );
}

export default function NewIdeaScreen() {
    const ui = useStyles(makeUi);
    const router = useRouter();
    const tripId = useSelectedTrip();
    const done = () => router.back();

    return (
        <SafeAreaView style={ui.fill}>
            <ScrollView contentContainerStyle={[ui.content, ui.form]} keyboardShouldPersistTaps="handled">
                <Text style={ui.screenTitle}>Ask the group</Text>
                {tripId && <IdeaForm tripId={tripId} onDone={done} />}
                <Button variant="ghost" label="Cancel" onPress={done} />
            </ScrollView>
        </SafeAreaView>
    );
}
