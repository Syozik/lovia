import { useTrip } from "@lovia/api";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {Text, View } from "react-native";
import { Choice } from "../components/Choice";
import { DocForm } from "../forms/DocForm";
import { ExpenseForm } from "../forms/ExpenseForm";
import { PlanForm } from "../forms/PlanForm";
import { TodoForm } from "../forms/TodoForm";
import { useSelectedTrip } from "../selection";
import { useStyles } from "../theme";
import { makeUi } from "../ui";
import { SheetScreen } from "../components/Sheet";

type Kind = "plan" | "todo" | "doc" | "expense";

const KINDS: { kind: Kind; label: string }[] = [
    { kind: "plan", label: "Plan" },
    { kind: "todo", label: "To do" },
    { kind: "doc", label: "Document" },
    { kind: "expense", label: "Expense" },
];

function kindOf(value: string | undefined): Kind {
    return KINDS.find((option) => option.kind === value)?.kind ?? "plan";
}

export default function NewItemScreen() {
    const ui = useStyles(makeUi);
    const router = useRouter();
    const params = useLocalSearchParams<{ kind?: string; day?: string; id?: string; name?: string }>();
    const tripId = useSelectedTrip();
    const { data: trip } = useTrip(tripId ?? null);
    const [kind, setKind] = useState<Kind>(kindOf(params.kind));
    const editing = params.id !== undefined;
    const done = () => router.back();

    const plan = editing ? trip?.plan.find((item) => item.id === params.id) : undefined;
    const todo = editing ? trip?.todos.find((item) => item.id === params.id) : undefined;
    const expense = editing ? trip?.expenses.find((item) => item.id === params.id) : undefined;
    const lost = editing && trip !== undefined && !plan && !todo && !expense;

    return (
        <SheetScreen title={editing ? (plan ?? todo ?? expense)?.name ?? "Edit" : trip ? `Add to ${trip.name}` : "Add to the trip"}>

                {!editing && (
                    <View style={ui.chipsWrap} accessibilityRole="radiogroup">
                        {KINDS.map((option) => (
                            <Choice
                                key={option.kind}
                                label={option.label}
                                active={kind === option.kind}
                                onPress={() => setKind(option.kind)}
                            />
                        ))}
                    </View>
                )}

                {lost && <Text style={ui.emptyText}>This is no longer on the trip.</Text>}

                {trip && !lost && kind === "plan" && (
                    <PlanForm key={plan?.id ?? "new"} trip={trip} existing={plan} preset={params.day} suggested={params.name} onDone={done} />
                )}
                {trip && !lost && kind === "todo" && <TodoForm key={todo?.id ?? "new"} trip={trip} existing={todo} onDone={done} />}
                {trip && !lost && kind === "doc" && <DocForm trip={trip} onDone={done} />}
                {trip && !lost && kind === "expense" && (
                    <ExpenseForm key={expense?.id ?? "new"} trip={trip} existing={expense} onDone={done} />
                )}
            </SheetScreen>
    );
}
