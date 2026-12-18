import { daysBetween, eachDay } from "./dates";
import type { ClockTime, IsoDate, PlanItem, Todo, Trip } from "./types";

export type Phase = "before" | "during" | "after";

type Dated = { startsOn: IsoDate; endsOn: IsoDate };

export function tripPhase(trip: Dated, today: IsoDate): Phase {
    if (today < trip.startsOn) return "before";
    return today > trip.endsOn ? "after" : "during";
}

export function daysToGo(trip: Dated, today: IsoDate): number {
    return daysBetween(today, trip.startsOn);
}

export function dayNumber(trip: Dated, today: IsoDate): number {
    return daysBetween(trip.startsOn, today) + 1;
}

export function tripLength(trip: Dated): number {
    return daysBetween(trip.startsOn, trip.endsOn) + 1;
}

export function nights(trip: Dated): number {
    return daysBetween(trip.startsOn, trip.endsOn);
}

function byTime(a: PlanItem, b: PlanItem): number {
    if (a.time === b.time) return a.name.localeCompare(b.name);
    if (a.time === null) return 1;
    if (b.time === null) return -1;
    return a.time < b.time ? -1 : 1;
}

export type PlanDay = { day: IsoDate; items: PlanItem[] };

export function planByDay(trip: Pick<Trip, "startsOn" | "endsOn" | "plan">): PlanDay[] {
    return eachDay(trip.startsOn, trip.endsOn).map((day) => ({
        day,
        items: trip.plan.filter((item) => item.day === day).sort(byTime),
    }));
}

export function nextUp(trip: Pick<Trip, "plan">, today: IsoDate, now: ClockTime): PlanItem | null {
    const ahead = trip.plan
        .filter((item) => item.day > today || (item.day === today && (item.time === null || item.time >= now)))
        .sort((a, b) => (a.day === b.day ? byTime(a, b) : a.day < b.day ? -1 : 1));
    return ahead[0] ?? null;
}

export function todoProgress(todos: readonly Todo[]): { done: number; total: number } {
    return { done: todos.filter((todo) => todo.done).length, total: todos.length };
}

export function openTodos(todos: readonly Todo[]): Todo[] {
    return todos
        .filter((todo) => !todo.done)
        .sort((a, b) => {
            if (a.due === b.due) return a.name.localeCompare(b.name);
            if (a.due === null) return 1;
            if (b.due === null) return -1;
            return a.due < b.due ? -1 : 1;
        });
}
