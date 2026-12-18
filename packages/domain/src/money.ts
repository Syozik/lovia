import type { Cents, Expense, Member } from "./types";

export function shares(expense: Pick<Expense, "amount" | "sharedBy" | "paidBy">): Map<string, Cents> {
    const people = [...expense.sharedBy].sort();
    const base = Math.floor(expense.amount / people.length);
    const left = expense.amount - base * people.length;
    const absorbs = people.includes(expense.paidBy);
    return new Map(
        people.map((id, index) => [id, base + (absorbs ? (id === expense.paidBy ? left : 0) : index < left ? 1 : 0)]),
    );
}

export function shareOf(expense: Expense, memberId: string): Cents {
    return shares(expense).get(memberId) ?? 0;
}

export function totalSpent(expenses: readonly Expense[]): Cents {
    return expenses.reduce((sum, expense) => (expense.kind === "expense" ? sum + expense.amount : sum), 0);
}

export function spentBy(expenses: readonly Expense[], memberId: string): Cents {
    return expenses.reduce((sum, expense) => (expense.kind === "expense" ? sum + shareOf(expense, memberId) : sum), 0);
}

export type Balance = { memberId: string; net: Cents };

export function balances(members: readonly Pick<Member, "id">[], expenses: readonly Expense[]): Balance[] {
    const net = new Map(members.map((member) => [member.id, 0]));
    for (const expense of expenses) {
        net.set(expense.paidBy, (net.get(expense.paidBy) ?? 0) + expense.amount);
        for (const [id, share] of shares(expense)) net.set(id, (net.get(id) ?? 0) - share);
    }
    return members.map((member) => ({ memberId: member.id, net: net.get(member.id) ?? 0 }));
}

export type Transfer = { from: string; to: string; amount: Cents };

export function settleUp(list: readonly Balance[]): Transfer[] {
    const owing = list.filter((entry) => entry.net < 0).map((entry) => ({ id: entry.memberId, left: -entry.net }));
    const owed = list.filter((entry) => entry.net > 0).map((entry) => ({ id: entry.memberId, left: entry.net }));
    owing.sort((a, b) => b.left - a.left);
    owed.sort((a, b) => b.left - a.left);

    const transfers: Transfer[] = [];
    let i = 0;
    let j = 0;
    while (i < owing.length && j < owed.length) {
        const from = owing[i]!;
        const to = owed[j]!;
        const amount = Math.min(from.left, to.left);
        transfers.push({ from: from.id, to: to.id, amount });
        from.left -= amount;
        to.left -= amount;
        if (from.left === 0) i += 1;
        if (to.left === 0) j += 1;
    }
    return transfers;
}
