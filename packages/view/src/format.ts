import { dateOf, daysToGo, dayNumber, tripLength, tripPhase } from "@lovia/domain";
import type { Audience, Cents, Expense, IsoDate, Member, SharedDocument, Todo } from "@lovia/domain";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(day: IsoDate) {
    const date = dateOf(day);
    return {
        weekday: WEEKDAYS[date.getUTCDay()] ?? "",
        date: date.getUTCDate(),
        month: MONTHS[date.getUTCMonth()] ?? "",
        year: date.getUTCFullYear(),
    };
}

export function shortDay(day: IsoDate): string {
    const { weekday, date } = parts(day);
    return `${weekday} ${date}`;
}

export function longDay(day: IsoDate): string {
    const { weekday, date, month } = parts(day);
    return `${weekday} ${date} ${month}`;
}

export function dayRange(from: IsoDate, to: IsoDate): string {
    const start = parts(from);
    const end = parts(to);
    const head = start.month === end.month ? `${start.weekday} ${start.date}` : longDay(from);
    return `${head} – ${longDay(to)}`;
}

export function yearOf(day: IsoDate): number {
    return parts(day).year;
}

export function plural(count: number, one: string, many = `${one}s`): string {
    return `${count} ${count === 1 ? one : many}`;
}

export function people(members: readonly Member[]): string {
    const names = members.map((member) => (member.isOwner ? "You" : member.name));
    if (names.length <= 1) return "Just you";
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function money(amount: Cents): string {
    return (amount / 100).toLocaleString("en-IE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export type Countdown = { figure: string; unit: string };

export function countdown(trip: { startsOn: IsoDate; endsOn: IsoDate }, today: IsoDate): Countdown {
    const phase = tripPhase(trip, today);
    if (phase === "during") return { figure: `Day ${dayNumber(trip, today)}`, unit: `of ${tripLength(trip)}` };
    if (phase === "after") return { figure: "Done", unit: `${plural(tripLength(trip), "day")} away` };
    const days = daysToGo(trip, today);
    return { figure: String(days), unit: days === 1 ? "day to go" : "days to go" };
}

export function whenLabel(trip: { startsOn: IsoDate; endsOn: IsoDate }, today: IsoDate): string {
    const phase = tripPhase(trip, today);
    if (phase === "during") return "happening now";
    if (phase === "after") return "past";
    const days = daysToGo(trip, today);
    return days === 1 ? "tomorrow" : `in ${days} days`;
}

export function todoNote(todo: Todo, members: readonly Member[]): string {
    const owner = members.find((member) => member.id === todo.ownerId);
    const who = owner ? (owner.isOwner ? "You" : owner.name) : todo.shared ? "Anyone" : "Just you";
    return todo.due ? `${who} · by ${longDay(todo.due)}` : who;
}

export function who(members: readonly Member[], memberId: string): string {
    const member = members.find((entry) => entry.id === memberId);
    return member ? (member.isOwner ? "You" : member.name) : "Someone";
}

export function fileSize(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isImage(document: Pick<SharedDocument, "mime">): boolean {
    return document.mime.startsWith("image/");
}

export function documentNote(document: SharedDocument): string {
    return `${isImage(document) ? "Image" : "PDF"} · ${fileSize(document.size)} · added ${longDay(document.addedOn)}`;
}

export function expenseNote(expense: Expense, members: readonly Member[]): string {
    const payer = who(members, expense.paidBy);
    if (expense.kind === "payment") return `${payer} paid ${who(members, expense.sharedBy[0] ?? "").replace("You", "you")} back · ${longDay(expense.day)}`;
    const split =
        expense.sharedBy.length === members.length && members.length > 1
            ? "split between everyone"
            : expense.sharedBy.length === 1 && expense.sharedBy[0] === expense.paidBy
              ? "not split"
              : expense.sharedBy.length === 1
                ? `for ${who(members, expense.sharedBy[0] ?? "").replace("You", "you")} only`
                : `split ${expense.sharedBy.length} ways`;
    return members.length > 1 ? `${payer} paid · ${split} · ${longDay(expense.day)}` : longDay(expense.day);
}

export function list(names: readonly string[]): string {
    if (names.length <= 1) return names[0] ?? "";
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function audienceNote(sharedWith: Audience, members: readonly Member[]): string {
    if (sharedWith === "all") return "Everyone on the trip";
    const names = members.filter((member) => sharedWith.includes(member.id)).map((member) => member.name);
    return names.length === 0 ? "Only you" : `You and ${list(names)}`;
}
