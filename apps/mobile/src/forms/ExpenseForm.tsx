import { useAddExpense, useDeleteExpense, useUpdateExpense } from "@lovia/api";
import { isoDay } from "@lovia/domain";
import type { Expense, Trip } from "@lovia/domain";
import { longDay } from "@lovia/view";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Button } from "../components/Button";
import { Choice } from "../components/Choice";
import { Field } from "../components/Field";
import { pickDay } from "../components/pickers";
import { amountText, friendly, parseAmount } from "../format";
import { useStyles } from "../theme";
import { makeUi } from "../ui";

type Props = { trip: Trip; existing?: Expense | undefined; onDone: () => void };

export function ExpenseForm({ trip, existing, onDone }: Props) {
    const ui = useStyles(makeUi);
    const add = useAddExpense(trip.id);
    const update = useUpdateExpense(trip.id);
    const remove = useDeleteExpense(trip.id);
    const owner = trip.members.find((member) => member.isOwner);
    const group = trip.members.length > 1;
    const today = isoDay(new Date());
    const [name, setName] = useState(existing?.name ?? "");
    const [amount, setAmount] = useState(existing ? amountText(existing.amount) : "");
    const [day, setDay] = useState(existing?.day ?? today);
    const [paidBy, setPaidBy] = useState(existing?.paidBy ?? owner?.id ?? "");
    const [sharedBy, setSharedBy] = useState<string[]>(existing?.sharedBy ?? trip.members.map((member) => member.id));
    const cents = parseAmount(amount);
    const busy = add.isPending || update.isPending || remove.isPending;
    const blocked = busy || !name.trim() || cents === null || !paidBy || sharedBy.length === 0;
    const error = friendly(add.error) ?? friendly(update.error) ?? friendly(remove.error);

    function toggle(id: string) {
        setSharedBy(sharedBy.includes(id) ? sharedBy.filter((entry) => entry !== id) : [...sharedBy, id]);
    }

    function submit() {
        if (cents === null) return;
        const expense = { kind: "expense" as const, name: name.trim(), amount: cents, day, paidBy, sharedBy };
        if (existing) update.mutate({ id: existing.id, ...expense }, { onSuccess: onDone });
        else add.mutate(expense, { onSuccess: onDone });
    }

    return (
        <>
            <Field label="What for" placeholder="Groceries for the flat" value={name} onChangeText={setName} autoFocus={!existing} />

            <View style={ui.pair}>
                <View style={ui.pairItem}>
                    <Field
                        label="Amount, €"
                        placeholder="0.00"
                        value={amount}
                        onChangeText={setAmount}
                        keyboardType="decimal-pad"
                        hint={amount.trim() !== "" && cents === null ? "Enter an amount above zero." : undefined}
                    />
                </View>
                <View style={[ui.fieldGroup, ui.pairItem]}>
                    <Text style={ui.label}>Day</Text>
                    <Pressable accessibilityRole="button" style={ui.pick} onPress={() => pickDay(day, setDay)}>
                        <Text style={ui.pickText}>{longDay(day)}</Text>
                    </Pressable>
                </View>
            </View>

            {group && (
                <>
                    <View style={ui.fieldGroup}>
                        <Text style={ui.label}>Paid by</Text>
                        <View style={ui.chipsWrap}>
                            {trip.members.map((member) => (
                                <Choice
                                    key={member.id}
                                    label={member.isOwner ? "You" : member.name}
                                    active={paidBy === member.id}
                                    onPress={() => setPaidBy(member.id)}
                                />
                            ))}
                        </View>
                    </View>
                    <View style={ui.fieldGroup}>
                        <Text style={ui.label}>Split evenly between</Text>
                        <View style={ui.chipsWrap}>
                            {trip.members.map((member) => (
                                <Choice
                                    key={member.id}
                                    multi
                                    label={member.isOwner ? "You" : member.name}
                                    active={sharedBy.includes(member.id)}
                                    onPress={() => toggle(member.id)}
                                />
                            ))}
                        </View>
                    </View>
                </>
            )}

            {error && <Text style={ui.error}>{error}</Text>}

            <Button label={busy ? "One moment…" : existing ? "Save" : "Add expense"} disabled={blocked} onPress={submit} />
            {existing && (
                <Button
                    variant="danger"
                    label="Delete expense"
                    disabled={busy}
                    onPress={() => remove.mutate(existing.id, { onSuccess: onDone })}
                />
            )}
        </>
    );
}
