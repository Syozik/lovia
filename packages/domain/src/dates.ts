import type { ClockTime, IsoDate } from "./types";

const DAY_MS = 86_400_000;

function toUtc(day: IsoDate): number {
    const [year, month, date] = day.split("-").map(Number);
    return Date.UTC(year ?? 1970, (month ?? 1) - 1, date ?? 1);
}

function pad(value: number): string {
    return String(value).padStart(2, "0");
}

export function isoDay(date: Date): IsoDate {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function clockTime(date: Date): ClockTime {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function daysBetween(from: IsoDate, to: IsoDate): number {
    return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

export function addDays(day: IsoDate, count: number): IsoDate {
    return new Date(toUtc(day) + count * DAY_MS).toISOString().slice(0, 10);
}

export function eachDay(from: IsoDate, to: IsoDate): IsoDate[] {
    const length = Math.max(0, daysBetween(from, to)) + 1;
    return Array.from({ length }, (_, index) => addDays(from, index));
}

export function dateOf(day: IsoDate): Date {
    return new Date(toUtc(day));
}
