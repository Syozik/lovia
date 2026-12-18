import type { DocKind } from "@lovia/domain";

export const DOC_GROUPS: { kind: DocKind; label: string; hint: string }[] = [
    { kind: "travel", label: "Travel", hint: "Tickets and boarding passes" },
    { kind: "booking", label: "Bookings", hint: "Stays, tables and activities" },
    { kind: "personal", label: "Personal", hint: "Passport, insurance, health card" },
];
