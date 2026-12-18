import { useDeleteTodo, useToggleTodo } from "@lovia/api";
import { FoldKicker } from "./foldKicker";
import { clockTime, isoDay, nextUp, openTodos, todoProgress } from "@lovia/domain";
import type { Todo, Trip } from "@lovia/domain";
import { useState } from "react";
import { countdown, dayRange, longDay, people, plural, todoNote, yearOf } from "@lovia/view";
import { Check, Pencil, X } from "lucide-react";
import type { AddTarget } from "../navigation";
import { IdeasSection } from "./ideasSection";
import { PeopleSection } from "./peopleSection";
import { StaySection } from "./staySection";
import { TodayPanel } from "./todayPanel";
import { TripActions } from "./tripActions";
import { TripEditSheet } from "./tripEditSheet";

type Props = {
    trip: Trip;
    onAdd: (target: AddTarget) => void;
    onOpenPlan: () => void;
    onOpenDoc: (documentId: string) => void;
};

export function TripTab({ trip, onAdd, onOpenPlan, onOpenDoc }: Props) {
    const [editing, setEditing] = useState(false);
    const now = new Date();
    const today = isoDay(now);
    const count = countdown(trip, today);
    const next = nextUp(trip, today, clockTime(now));
    const progress = todoProgress(trip.todos);
    const toggle = useToggleTodo(trip.id);
    const remove = useDeleteTodo(trip.id);
    const todos = [...openTodos(trip.todos), ...trip.todos.filter((todo) => todo.done)];
    const during = today >= trip.startsOn && today <= trip.endsOn;

    function todoRow(todo: Todo) {
        return (
            <li className={`row${todo.done ? " row-done" : ""}`} key={todo.id}>
                <button
                    className={`check${todo.done ? " checked" : ""}`}
                    role="checkbox"
                    aria-checked={todo.done}
                    aria-label={todo.name}
                    onClick={() => toggle.mutate({ todoId: todo.id, done: !todo.done })}
                >
                    {todo.done && <Check size={13} strokeWidth={2.5} aria-hidden />}
                </button>
                <button className="row-main row-open" onClick={() => onAdd({ kind: "todo", todo })}>
                    <span className="row-title">{todo.name}</span>
                    <span className={`row-note${!todo.done && todo.due !== null && todo.due < today ? " overdue" : ""}`}>
                        {todoNote(todo, trip.members)}
                        {!todo.done && todo.due !== null && todo.due < today ? " · overdue" : ""}
                    </span>
                </button>
                <button className="icon-quiet" aria-label={`Remove ${todo.name}`} onClick={() => remove.mutate(todo.id)}>
                    <X size={15} strokeWidth={1.5} aria-hidden />
                </button>
            </li>
        );
    }

    return (
        <>
            <header className="hero">
                <span className="kicker">
                    {dayRange(trip.startsOn, trip.endsOn)} {yearOf(trip.endsOn)}
                </span>
                <div className="hero-line">
                    <h2 className="hero-title">{trip.name}</h2>
                    {trip.role === "owner" && (
                        <button className="icon-quiet" aria-label="Edit trip details" onClick={() => setEditing(true)}>
                            <Pencil size={15} strokeWidth={1.5} aria-hidden />
                        </button>
                    )}
                </div>
                <div className="hero-count">
                    <span className="hero-figure">{count.figure}</span>
                    <span className="hero-unit">{count.unit}</span>
                </div>
                <span className="hero-people">{people(trip.members)}</span>
            </header>

            <div className="trip-main">
            {during ? (
                <section className="section">
                    <div className="section-head">
                        <FoldKicker id="today">Today · {longDay(today)}</FoldKicker>
                        <button className="btn btn-ghost link" onClick={onOpenPlan}>
                            Whole plan
                        </button>
                    </div>
                    <TodayPanel
                        trip={trip}
                        today={today}
                        now={clockTime(now)}
                        onOpenItem={(plan) => onAdd({ kind: "plan", plan })}
                        onOpenDoc={onOpenDoc}
                        onAdd={() => onAdd({ kind: "plan", day: today })}
                    />
                </section>
            ) : (
                <section className="section">
                    <div className="section-head">
                        <FoldKicker id="next" empty={!next}>Next up</FoldKicker>
                        <button className="btn btn-ghost link" onClick={onOpenPlan}>
                            {plural(trip.plan.length, "plan item")}
                        </button>
                    </div>
                    {next ? (
                        <button className="panel next" onClick={onOpenPlan}>
                            <span className="next-when">
                                {longDay(next.day)}
                                {next.time ? ` · ${next.time}` : ""}
                            </span>
                            <span className="next-name">{next.name}</span>
                            {next.note && <span className="row-note">{next.note}</span>}
                        </button>
                    ) : (
                        <div className="panel empty">
                            <span>Nothing planned yet.</span>
                            <button className="btn btn-primary" onClick={() => onAdd({ kind: "plan" })}>
                                Add the first plan item
                            </button>
                        </div>
                    )}
                </section>
            )}

            <section className="section">
                <div className="section-head">
                    <FoldKicker id="todo" empty={trip.todos.length === 0}>To do</FoldKicker>
                    <button className="btn btn-ghost link" onClick={() => onAdd({ kind: "todo" })}>
                        Add a to-do
                    </button>
                </div>
                {progress.total > 0 ? (
                    <div className="panel">
                        <div className="progress-line">
                            <span>
                                {progress.done} of {progress.total} done
                            </span>
                        </div>
                        <div
                            className="progress"
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={progress.total}
                            aria-valuenow={progress.done}
                        >
                            <span style={{ width: `${(progress.done / progress.total) * 100}%` }} />
                        </div>
                        <ul className="rows">{todos.map(todoRow)}</ul>
                    </div>
                ) : (
                    <div className="panel empty">
                        <span>No to-dos yet. Tickets to buy, things to pack, who brings what.</span>
                    </div>
                )}
            </section>

            </div>

            <div className="trip-side">
            <StaySection trip={trip} />

            <IdeasSection trip={trip} onAdd={onAdd} />

            <PeopleSection trip={trip} />

            <TripActions trip={trip} />
            </div>

            {editing && <TripEditSheet trip={trip} onClose={() => setEditing(false)} />}
        </>
    );
}
