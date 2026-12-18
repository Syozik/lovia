import { useAddTodo, useDeleteTodo, useUpdateTodo } from "@lovia/api";
import type { Todo, Trip } from "@lovia/domain";
import { longDay } from "@lovia/view";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Button } from "../components/Button";
import { Choice } from "../components/Choice";
import { Field } from "../components/Field";
import { pickDay } from "../components/pickers";
import { friendly } from "../format";
import { allowReminders } from "../reminders";
import { useStyles } from "../theme";
import { makeUi } from "../ui";

type Props = { trip: Trip; existing?: Todo | undefined; onDone: () => void };

export function TodoForm({ trip, existing, onDone }: Props) {
    const ui = useStyles(makeUi);
    const add = useAddTodo(trip.id);
    const update = useUpdateTodo(trip.id);
    const remove = useDeleteTodo(trip.id);
    const [name, setName] = useState(existing?.name ?? "");
    const [due, setDue] = useState<string | null>(existing?.due ?? null);
    const [ownerId, setOwnerId] = useState<string | null>(existing?.ownerId ?? null);
    const busy = add.isPending || update.isPending || remove.isPending;
    const blocked = busy || !name.trim();
    const error = friendly(add.error) ?? friendly(update.error) ?? friendly(remove.error);

    async function submit() {
        if (due && due !== existing?.due) await allowReminders();
        if (existing) update.mutate({ id: existing.id, name: name.trim(), due, ownerId }, { onSuccess: onDone });
        else add.mutate({ name: name.trim(), due, ownerId, shared: true }, { onSuccess: onDone });
    }

    return (
        <>
            <Field
                label="What needs doing"
                placeholder="Buy Pena Palace tickets"
                value={name}
                onChangeText={setName}
                autoFocus={!existing}
            />

            {trip.members.length > 1 && (
                <View style={ui.fieldGroup}>
                    <Text style={ui.label}>Who</Text>
                    <View style={ui.chipsWrap}>
                        <Choice label="Anyone" active={ownerId === null} onPress={() => setOwnerId(null)} />
                        {trip.members.map((member) => (
                            <Choice
                                key={member.id}
                                label={member.isOwner ? "You" : member.name}
                                active={ownerId === member.id}
                                onPress={() => setOwnerId(member.id)}
                            />
                        ))}
                    </View>
                </View>
            )}

            <View style={ui.fieldGroup}>
                <Text style={ui.label}>Due (optional)</Text>
                <View style={ui.pair}>
                    <Pressable
                        accessibilityRole="button"
                        style={[ui.pick, ui.pairItem]}
                        onPress={() => pickDay(due, setDue, { max: trip.endsOn })}
                    >
                        <Text style={[ui.pickText, !due && ui.pickPlaceholder]}>{due ? longDay(due) : "No date"}</Text>
                    </Pressable>
                    {due && <Button variant="ghost" label="Clear" onPress={() => setDue(null)} />}
                </View>
                {due && <Text style={ui.rowNote}>You get a reminder on this phone at 09:00 that day.</Text>}
            </View>

            {error && <Text style={ui.error}>{error}</Text>}

            <Button label={busy ? "One moment…" : existing ? "Save" : "Add to-do"} disabled={blocked} onPress={() => void submit()} />
            {existing && (
                <Button
                    variant="danger"
                    label="Delete to-do"
                    disabled={busy}
                    onPress={() => remove.mutate(existing.id, { onSuccess: onDone })}
                />
            )}
        </>
    );
}
