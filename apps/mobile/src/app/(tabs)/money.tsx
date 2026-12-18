import { useAddExpense, useDeleteExpense, useTrip } from "@lovia/api";
import { balances, isoDay, settleUp, spentBy, totalSpent } from "@lovia/domain";
import type { Expense, Transfer, Trip } from "@lovia/domain";
import { expenseNote, money, who } from "@lovia/view";
import { useRouter } from "expo-router";
import { X } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "../../components/Button";
import { Screen } from "../../components/Screen";
import { friendly } from "../../format";
import { LofitCard } from "../../sections/LofitCard";
import { useTripId } from "../../selection";
import type { Colors } from "../../theme";
import { fonts, useStyles, useTheme } from "../../theme";
import { makeUi } from "../../ui";

function owes(trip: Trip, transfer: Transfer): string {
    const from = who(trip.members, transfer.from);
    const to = who(trip.members, transfer.to);
    return from === "You" ? `You owe ${to}` : `${from} owes ${to === "You" ? "you" : to}`;
}

export default function MoneyScreen() {
    const ui = useStyles(makeUi);
    const styles = useStyles(makeStyles);
    const { colors } = useTheme();
    const router = useRouter();
    const tripId = useTripId();
    const { data: trip } = useTrip(tripId);
    const add = useAddExpense(tripId);
    const remove = useDeleteExpense(tripId);

    if (!trip) return <Screen tripName="…" tabs>{null}</Screen>;

    const spent = totalSpent(trip.expenses);
    const owner = trip.members.find((member) => member.isMe);
    const group = trip.members.length > 1;
    const transfers = settleUp(balances(trip.members, trip.expenses));
    const left = trip.budget === null ? null : trip.budget - spent;
    const error = friendly(add.error) ?? friendly(remove.error);

    function settle(transfer: Transfer) {
        add.mutate({
            kind: "payment",
            name: "Settled up",
            amount: transfer.amount,
            day: isoDay(new Date()),
            paidBy: transfer.from,
            sharedBy: [transfer.to],
        });
    }

    function expenseRow(expense: Expense, index: number) {
        const mine = trip?.role === "owner" || expense.addedBy === owner?.id;
        const editable = expense.kind === "expense" && mine;
        return (
            <Pressable
                key={expense.id}
                accessibilityRole="button"
                disabled={!editable}
                style={[ui.row, index > 0 && ui.rowDivider]}
                onPress={() => router.push({ pathname: "/new-item", params: { kind: "expense", id: expense.id } })}
            >
                <View style={ui.rowMain}>
                    <Text style={ui.rowTitle}>{expense.name}</Text>
                    <Text style={ui.rowNote}>{expenseNote(expense, trip?.members ?? [])}</Text>
                </View>
                <Text style={styles.amount}>€ {money(expense.amount)}</Text>
                {expense.kind === "payment" && mine && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${expense.name}`}
                        hitSlop={10}
                        onPress={() => remove.mutate(expense.id)}
                    >
                        <X size={15} strokeWidth={1.5} color={colors.subtle} />
                    </Pressable>
                )}
            </Pressable>
        );
    }

    return (
        <Screen tripName={trip.name} tabs>
            <View style={ui.hero}>
                <Text style={ui.kicker}>Money</Text>
                <View style={ui.figureRow}>
                    <Text style={ui.figure}>€ {money(spent)}</Text>
                    <Text style={ui.quiet}>spent{group ? " by the group" : ""}</Text>
                </View>
                {group && owner && <Text style={ui.quiet}>Your share is € {money(spentBy(trip.expenses, owner.id))}</Text>}
            </View>

            {trip.budget !== null && left !== null && (
                <View style={ui.panel}>
                    <View style={ui.switchLine}>
                        <Text style={ui.rowTitle}>{left >= 0 ? `€ ${money(left)} left` : `€ ${money(-left)} over budget`}</Text>
                        <Text style={ui.rowNote}>of € {money(trip.budget)}</Text>
                    </View>
                    <View style={styles.track}>
                        <View
                            style={[
                                styles.bar,
                                left < 0 && styles.over,
                                { width: `${trip.budget > 0 ? Math.min(100, (spent / trip.budget) * 100) : 100}%` },
                            ]}
                        />
                    </View>
                </View>
            )}

            {group && trip.expenses.length > 0 && (
                <View style={ui.section}>
                    <Text style={[ui.kicker, ui.kickerAccent]}>Who owes whom</Text>
                    {transfers.length === 0 ? (
                        <View style={[ui.panel, ui.empty]}>
                            <Text style={ui.emptyText}>Everyone is settled up.</Text>
                        </View>
                    ) : (
                        <View style={ui.panel}>
                            {transfers.map((transfer, index) => (
                                <View key={`${transfer.from}-${transfer.to}`} style={[ui.row, index > 0 && ui.rowDivider]}>
                                    <View style={ui.rowMain}>
                                        <Text style={ui.rowTitle}>{owes(trip, transfer)}</Text>
                                        <Text style={ui.rowNote}>€ {money(transfer.amount)}</Text>
                                    </View>
                                    <Button
                                        variant="secondary"
                                        label="Mark paid"
                                        disabled={add.isPending}
                                        style={styles.small}
                                        onPress={() => settle(transfer)}
                                    />
                                </View>
                            ))}
                        </View>
                    )}
                </View>
            )}

            <View style={ui.section}>
                <Text style={[ui.kicker, ui.kickerAccent]}>Expenses</Text>
                {trip.expenses.length === 0 ? (
                    <View style={[ui.panel, ui.empty]}>
                        <Text style={ui.emptyText}>
                            Nothing spent yet. Add the first expense{group ? " and it is split for you" : ""}.
                        </Text>
                    </View>
                ) : (
                    <View style={ui.panel}>{trip.expenses.map(expenseRow)}</View>
                )}
                {trip.expenses.some((expense) => expense.kind === "expense") && (
                    <Text style={ui.rowNote}>Tap an expense to change or delete it.</Text>
                )}
            </View>

            {error && <Text style={ui.error}>{error}</Text>}

            <Button label="Add an expense" onPress={() => router.push({ pathname: "/new-item", params: { kind: "expense" } })} />

            {trip.role === "owner" && <LofitCard trip={trip} />}
        </Screen>
    );
}

const makeStyles = (colors: Colors) =>
    StyleSheet.create({
        amount: { fontFamily: fonts.medium, fontSize: 14, color: colors.text, fontVariant: ["tabular-nums"] },
        track: { height: 4, marginTop: 10, borderRadius: 2, overflow: "hidden", backgroundColor: colors.chip },
        bar: { height: 4, borderRadius: 2, backgroundColor: colors.accent },
        over: { backgroundColor: colors.danger },
        small: { minHeight: 34, paddingHorizontal: 12 },
    });
