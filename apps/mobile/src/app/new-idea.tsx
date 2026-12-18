import { useAddIdea } from "@lovia/api";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Switch, Text, View } from "react-native";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { friendly } from "../format";
import { useSelectedTrip } from "../selection";
import { useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";
import { SheetScreen } from "../components/Sheet";

function IdeaForm({ tripId, onDone }: { tripId: string; onDone: () => void }) {
    const ui = useStyles(makeUi);
    const add = useAddIdea(tripId);
    const [title, setTitle] = useState("");
    const [note, setNote] = useState("");
    const [options, setOptions] = useState("");
    const [multi, setMulti] = useState(false);
    const { colors } = useTheme();
    const choices = options
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    const blocked = add.isPending || !title.trim() || choices.length === 1 || choices.length > 8;

    return (
        <>
            <Field
                label="What are you deciding"
                placeholder="Day trip to Sintra?"
                maxLength={80}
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
            <View style={ui.switchLine}>
                <Text style={ui.rowTitle}>People can pick more than one</Text>
                <Switch
                    value={multi}
                    onValueChange={setMulti}
                    trackColor={{ true: colors.accent, false: colors.chip }}
                    thumbColor={colors.surface}
                />
            </View>
            {choices.length === 1 && <Text style={ui.error}>Add a second option, or leave it empty for Yes / No.</Text>}
            {choices.length > 8 && <Text style={ui.error}>Eight options at most.</Text>}
            {add.error && <Text style={ui.error}>{friendly(add.error)}</Text>}
            <Button
                label={add.isPending ? "One moment…" : "Ask"}
                disabled={blocked}
                onPress={() => add.mutate({ title: title.trim(), note: note.trim(), options: choices, multi }, { onSuccess: onDone })}
            />
        </>
    );
}

export default function NewIdeaScreen() {
    const router = useRouter();
    const tripId = useSelectedTrip();
    const done = () => router.back();

    return (
        <SheetScreen title="Ask the group">
                {tripId && <IdeaForm tripId={tripId} onDone={done} />}
            </SheetScreen>
    );
}
