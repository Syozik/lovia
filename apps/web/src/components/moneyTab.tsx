import { useAddExpense, useDeleteExpense } from "@lovia/api";
import { balances, isoDay, settleUp, spentBy, totalSpent } from "@lovia/domain";
import type { Expense, Transfer, Trip } from "@lovia/domain";
import { expenseNote, money, who } from "@lovia/view";
import { Plus, X } from "lucide-react";
import type { AddTarget } from "../navigation";
import { LofitCard } from "./lofitCard";

type Props = {
    trip: Trip;
    onAdd: (target: AddTarget) => void;
};

function owes(trip: Trip, transfer: Transfer): string {
    const from = who(trip.members, transfer.from);
    const to = who(trip.members, transfer.to);
    return from === "You" ? `You owe ${to}` : `${from} owes ${to === "You" ? "you" : to}`;
}

export function MoneyTab({ trip, onAdd }: Props) {
    const add = useAddExpense(trip.id);
    const remove = useDeleteExpense(trip.id);
    const spent = totalSpent(trip.expenses);
    const owner = trip.members.find((member) => member.isMe);
    const group = trip.members.length > 1;
    const canChange = (expense: Expense) => trip.role === "owner" || expense.addedBy === owner?.id;
    const transfers = settleUp(balances(trip.members, trip.expenses));
    const left = trip.budget === null ? null : trip.budget - spent;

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

    return (
        <>
            <header className="hero">
                <span className="kicker">Money</span>
                <div className="hero-count">
                    <span className="hero-figure">€ {money(spent)}</span>
                    <span className="hero-unit">spent{group ? " by the group" : ""}</span>
                </div>
                {group && owner && <span className="hero-people">Your share is € {money(spentBy(trip.expenses, owner.id))}</span>}
            </header>

            {trip.budget !== null && left !== null && (
                <div className="panel">
                    <div className="progress-line">
                        <span>{left >= 0 ? `€ ${money(left)} left` : `€ ${money(-left)} over budget`}</span>
                        <span>of € {money(trip.budget)}</span>
                    </div>
                    <div className={`progress${left < 0 ? " over" : ""}`}>
                        <span style={{ width: `${trip.budget > 0 ? Math.min(100, (spent / trip.budget) * 100) : 100}%` }} />
                    </div>
                </div>
            )}

            {group && trip.expenses.length > 0 && (
                <section className="section">
                    <div className="section-head">
                        <span className="kicker kicker-accent">Who owes whom</span>
                    </div>
                    {transfers.length === 0 ? (
                        <div className="panel empty">
                            <span>Everyone is settled up.</span>
                        </div>
                    ) : (
                        <ul className="panel rows-panel">
                            {transfers.map((transfer) => (
                                <li className="row" key={`${transfer.from}-${transfer.to}`}>
                                    <div className="row-main">
                                        <div className="row-title">{owes(trip, transfer)}</div>
                                        <div className="row-note">€ {money(transfer.amount)}</div>
                                    </div>
                                    <button className="btn btn-secondary btn-sm" disabled={add.isPending} onClick={() => settle(transfer)}>
                                        Mark paid
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            )}

            <section className="section money-expenses">
                <div className="section-head">
                    <span className="kicker kicker-accent">Expenses</span>
                </div>
                {trip.expenses.length === 0 ? (
                    <div className="panel empty">
                        <span>Nothing spent yet. Add the first expense{group ? " and it is split for you" : ""}.</span>
                    </div>
                ) : (
                    <ul className="panel rows-panel">
                        {trip.expenses.map((expense) => (
                            <li className="row" key={expense.id}>
                                <button
                                    className="row-main row-open"
                                    disabled={expense.kind === "payment" || !canChange(expense)}
                                    onClick={() => onAdd({ kind: "expense", expense })}
                                >
                                    <span className="row-title">{expense.name}</span>
                                    <span className="row-note">
                                        {expenseNote(expense, trip.members)}
                                        {expense.addedBy ? ` · added by ${who(trip.members, expense.addedBy)}` : ""}
                                    </span>
                                </button>
                                <span className="amount">€ {money(expense.amount)}</span>
                                {canChange(expense) && (
                                    <button
                                        className="icon-quiet"
                                        aria-label={`Remove ${expense.name}`}
                                        onClick={() => remove.mutate(expense.id)}
                                    >
                                        <X size={15} strokeWidth={1.5} aria-hidden />
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <button className="btn btn-primary btn-block" onClick={() => onAdd({ kind: "expense" })}>
                <Plus size={16} strokeWidth={1.5} aria-hidden />
                Add an expense
            </button>

            {trip.role === "owner" && <LofitCard trip={trip} />}
        </>
    );
}
