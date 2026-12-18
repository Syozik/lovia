import { useFriendExpense, useRemoveFriendExpense } from "@lovia/api";
import { balances, isoDay, settleUp, totalSpent } from "@lovia/domain";
import type { FriendTrip } from "@lovia/domain";
import { longDay, money } from "@lovia/view";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { friendly, parseAmount } from "../navigation";
import { Sheet } from "./sheet";

type Props = { token: string; trip: FriendTrip };

function PaidSheet({ token, trip, onClose }: Props & { onClose: () => void }) {
    const add = useFriendExpense(token);
    const [name, setName] = useState("");
    const [amount, setAmount] = useState("");
    const [day, setDay] = useState<string>(isoDay(new Date()));
    const [sharedBy, setSharedBy] = useState(() => trip.members.map((member) => member.id));
    const cents = parseAmount(amount);
    const blocked = add.isPending || !name.trim() || cents === null || !day || sharedBy.length === 0;

    return (
        <Sheet label="I paid for something" onClose={onClose}>
            <h4 className="sheet-title">I paid for something</h4>
            <form
                className="form"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (blocked || cents === null) return;
                    add.mutate({ name: name.trim(), amount: cents, day, sharedBy }, { onSuccess: onClose });
                }}
            >
                <label className="field">
                    <span>What for</span>
                    <input
                        className="input"
                        placeholder="Taxi from the airport"
                        maxLength={80}
                        autoFocus
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                </label>
                <div className="field-row">
                    <label className="field">
                        <span>Amount, €</span>
                        <input
                            className="input"
                            inputMode="decimal"
                            placeholder="0.00"
                            value={amount}
                            onChange={(event) => setAmount(event.target.value)}
                        />
                    </label>
                    <label className="field">
                        <span>Day</span>
                        <input className="input" type="date" value={day} onChange={(event) => setDay(event.target.value)} />
                    </label>
                </div>
                <div className="field">
                    <span>Split evenly between</span>
                    <div className="chips-wrap">
                        {trip.members.map((member) => (
                            <button
                                type="button"
                                key={member.id}
                                aria-pressed={sharedBy.includes(member.id)}
                                className={`chip${sharedBy.includes(member.id) ? " active" : ""}`}
                                onClick={() =>
                                    setSharedBy((current) =>
                                        current.includes(member.id)
                                            ? current.filter((entry) => entry !== member.id)
                                            : [...current, member.id],
                                    )
                                }
                            >
                                {member.id === trip.youId ? "You" : member.name}
                            </button>
                        ))}
                    </div>
                </div>
                {add.error && <span className="form-error">{friendly(add.error)}</span>}
                <button className="btn btn-primary btn-block" type="submit" disabled={blocked}>
                    {add.isPending ? "One moment…" : "Add expense"}
                </button>
            </form>
        </Sheet>
    );
}

export function FriendMoney({ token, trip }: Props) {
    const remove = useRemoveFriendExpense(token);
    const [paying, setPaying] = useState(false);
    const nameOf = (id: string) => (id === trip.youId ? "You" : (trip.members.find((member) => member.id === id)?.name ?? "Someone"));
    const transfers = settleUp(balances(trip.members, trip.expenses));
    const mine = transfers.filter((transfer) => transfer.from === trip.youId || transfer.to === trip.youId);
    const shown = trip.youId ? mine : transfers;

    return (
        <section className="section">
            <div className="section-head">
                <span className="kicker kicker-accent">Money</span>
                <span className="row-note">€ {money(totalSpent(trip.expenses))} spent by the group</span>
            </div>

            {trip.expenses.length > 0 && (
                <ul className="panel rows-panel">
                    {shown.length === 0 && (
                        <li className="row">
                            <div className="row-main">
                                <div className="row-title">{trip.youId ? "You are settled up" : "Everyone is settled up"}</div>
                            </div>
                        </li>
                    )}
                    {shown.map((transfer) => (
                        <li className="row" key={`${transfer.from}-${transfer.to}`}>
                            <div className="row-main">
                                <div className="row-title">
                                    {transfer.from === trip.youId
                                        ? `You owe ${nameOf(transfer.to)}`
                                        : `${nameOf(transfer.from)} owes ${nameOf(transfer.to).replace("You", "you")}`}
                                </div>
                            </div>
                            <span className="amount">€ {money(transfer.amount)}</span>
                        </li>
                    ))}
                </ul>
            )}

            {trip.expenses.length === 0 ? (
                <div className="panel empty">
                    <span>Nothing spent yet.</span>
                </div>
            ) : (
                <ul className="panel rows-panel">
                    {trip.expenses.map((expense) => (
                        <li className="row" key={expense.id}>
                            <div className="row-main">
                                <div className="row-title">{expense.name}</div>
                                <div className="row-note">
                                    {expense.kind === "payment"
                                        ? `${nameOf(expense.paidBy)} paid ${nameOf(expense.sharedBy[0] ?? "").replace("You", "you")} back`
                                        : `${nameOf(expense.paidBy)} paid · split ${expense.sharedBy.length === trip.members.length ? "between everyone" : `${expense.sharedBy.length} ways`}`}
                                    {" · "}
                                    {longDay(expense.day)}
                                </div>
                            </div>
                            <span className="amount">€ {money(expense.amount)}</span>
                            {trip.youId !== null && expense.addedBy === trip.youId && (
                                <button
                                    className="icon-quiet"
                                    aria-label={`Remove ${expense.name}`}
                                    disabled={remove.isPending}
                                    onClick={() => remove.mutate(expense.id)}
                                >
                                    <X size={15} strokeWidth={1.5} aria-hidden />
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {trip.youId ? (
                <button className="btn btn-secondary btn-block" onClick={() => setPaying(true)}>
                    <Plus size={16} strokeWidth={1.5} aria-hidden />I paid for something
                </button>
            ) : (
                <span className="row-note">To add what you paid, ask {trip.owner} for your own link.</span>
            )}
            {remove.error && <span className="form-error">{friendly(remove.error)}</span>}
            {paying && <PaidSheet token={token} trip={trip} onClose={() => setPaying(false)} />}
        </section>
    );
}
