export type TabName = "trip" | "plan" | "docs" | "money";

import type { Expense, PlanItem, Todo } from "@lovia/domain";

export type AddTarget = {
    kind: "plan" | "todo" | "doc" | "expense";
    day?: string;
    name?: string;
    plan?: PlanItem;
    todo?: Todo;
    expense?: Expense;
};

export function friendly(error: Error | null): string | null {
    return error ? error.message.replace(/^API \d+: /, "") : null;
}

export function parseAmount(text: string): number | null {
    const amount = Number(text.trim().replace(",", "."));
    return text.trim() !== "" && Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : null;
}
