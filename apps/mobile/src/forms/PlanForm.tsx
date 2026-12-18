import { useAddPlanItem, useDeletePlanItem, useUpdatePlanItem } from "@lovia/api";
import { eachDay, isoDay } from "@lovia/domain";
import type { PlanItem, Trip } from "@lovia/domain";
import { shortDay } from "@lovia/view";
import { useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { Button } from "../components/Button";
import { Choice } from "../components/Choice";
import { Field } from "../components/Field";
import { pickTime } from "../components/pickers";
import { friendly } from "../format";
import { useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

type Props = {
    trip: Trip;
    existing?: PlanItem | undefined;
    preset?: string | undefined;
    suggested?: string | undefined;
    onDone: () => void;
};

export function PlanForm({ trip, existing, preset, suggested, onDone }: Props) {
    const ui = useStyles(makeUi);
    const { colors } = useTheme();
    const add = useAddPlanItem(trip.id);
    const update = useUpdatePlanItem(trip.id);
    const remove = useDeletePlanItem(trip.id);
    const days = eachDay(trip.startsOn, trip.endsOn);
    const today = isoDay(new Date());
    const [name, setName] = useState(existing?.name ?? suggested ?? "");
    const [day, setDay] = useState(
        existing?.day ?? (preset && days.includes(preset) ? preset : days.includes(today) ? today : trip.startsOn),
    );
    const [time, setTime] = useState<string | null>(existing?.time ?? null);
    const [note, setNote] = useState(existing?.note ?? "");
    const [fixed, setFixed] = useState(existing?.fixed ?? false);
    const [documentId, setDocumentId] = useState<string | null>(existing?.documentId ?? null);
    const busy = add.isPending || update.isPending || remove.isPending;
    const blocked = busy || !name.trim();
    const error = friendly(add.error) ?? friendly(update.error) ?? friendly(remove.error);

    function submit() {
        const item = { name: name.trim(), day, time, note: note.trim(), fixed, documentId };
        if (existing) update.mutate({ id: existing.id, ...item }, { onSuccess: onDone });
        else add.mutate(item, { onSuccess: onDone });
    }

    return (
        <>
            <Field label="What" placeholder="Dinner at Taberna da Rua" value={name} onChangeText={setName} />

            <View style={ui.fieldGroup}>
                <Text style={ui.label}>Day</Text>
                <View style={ui.chipsWrap}>
                    {days.map((option) => (
                        <Choice key={option} label={shortDay(option)} active={option === day} onPress={() => setDay(option)} />
                    ))}
                </View>
            </View>

            <View style={ui.fieldGroup}>
                <Text style={ui.label}>Time (optional)</Text>
                <View style={ui.pair}>
                    <Pressable accessibilityRole="button" style={[ui.pick, ui.pairItem]} onPress={() => pickTime(time, setTime)}>
                        <Text style={[ui.pickText, !time && ui.pickPlaceholder]}>{time ?? "Any time"}</Text>
                    </Pressable>
                    {time && <Button variant="ghost" label="Clear" onPress={() => setTime(null)} />}
                </View>
            </View>

            <Field label="Note (optional)" placeholder="Address, booking reference" value={note} onChangeText={setNote} />

            {trip.documents.length > 0 && (
                <View style={ui.fieldGroup}>
                    <Text style={ui.label}>Document (optional)</Text>
                    <View style={ui.chipsWrap}>
                        <Choice label="None" active={documentId === null} onPress={() => setDocumentId(null)} />
                        {trip.documents.map((document) => (
                            <Choice
                                key={document.id}
                                label={document.name}
                                active={documentId === document.id}
                                onPress={() => setDocumentId(document.id)}
                            />
                        ))}
                    </View>
                </View>
            )}

            <View style={ui.switchLine}>
                <Text style={ui.rowTitle}>{"Booked, so it can't move"}</Text>
                <Switch
                    value={fixed}
                    onValueChange={setFixed}
                    trackColor={{ true: colors.accent, false: colors.chip }}
                    thumbColor={colors.surface}
                />
            </View>

            {error && <Text style={ui.error}>{error}</Text>}

            <Button label={busy ? "One moment…" : existing ? "Save" : "Add to the plan"} disabled={blocked} onPress={submit} />
            {existing && (
                <Button
                    variant="danger"
                    label="Remove from the plan"
                    disabled={busy}
                    onPress={() => remove.mutate(existing.id, { onSuccess: onDone })}
                />
            )}
        </>
    );
}
