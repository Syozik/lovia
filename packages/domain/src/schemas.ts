import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2027-01-15.");
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 07:10.");
const name = z.string().trim().min(1, "Give it a name.").max(80);

export const newTripSchema = z
    .object({
        id: z.uuid().optional(),
        name,
        startsOn: isoDate,
        endsOn: isoDate,
        budget: z.number().int().nonnegative().nullable().default(null),
        members: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    })
    .refine((trip) => trip.endsOn >= trip.startsOn, {
        message: "The trip ends before it starts.",
        path: ["endsOn"],
    });

export const MAX_MEMBERS = 21;

export const newMemberSchema = z.object({ name: z.string().trim().min(1, "Give them a name.").max(40) });

export const newPlanItemSchema = z.object({
    id: z.uuid().optional(),
    day: isoDate,
    time: clock.nullable().default(null),
    name,
    note: z.string().trim().max(200).default(""),
    fixed: z.boolean().default(false),
    documentId: z.uuid().nullable().default(null),
});

export const newTodoSchema = z.object({
    id: z.uuid().optional(),
    name,
    due: isoDate.nullable().default(null),
    ownerId: z.uuid().nullable().default(null),
    shared: z.boolean().default(true),
});

export const todoPatchSchema = z.object({
    done: z.boolean().optional(),
    name: name.optional(),
    due: isoDate.nullable().optional(),
    ownerId: z.uuid().nullable().optional(),
});

export const DOC_KINDS = ["travel", "booking", "personal"] as const;
export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;

export const newDocumentSchema = z.object({
    id: z.uuid().optional(),
    name,
    kind: z.enum(DOC_KINDS),
    sharedWith: z.string().max(800).default(""),
    file: z.file().min(1, "That file is empty.").max(MAX_DOCUMENT_BYTES, "Files can be up to 15 MB."),
});

export const documentPatchSchema = z.object({
    sharedWith: z.union([z.literal("all"), z.array(z.uuid()).max(20)]),
});

const line = (max: number) => z.string().trim().max(max).default("");

export const staySchema = z.object({
    place: line(80),
    address: line(200),
    checkIn: line(40),
    checkOut: line(40),
    wifi: line(120),
    doorCode: line(60),
    notes: line(500),
});

export const tripPatchSchema = z
    .object({
        archived: z.boolean().optional(),
        name: name.optional(),
        startsOn: isoDate.optional(),
        endsOn: isoDate.optional(),
        budget: z.number().int().nonnegative().nullable().optional(),
        stay: staySchema.nullable().optional(),
    })
    .refine((patch) => !patch.startsOn || !patch.endsOn || patch.endsOn >= patch.startsOn, {
        message: "The trip ends before it starts.",
        path: ["endsOn"],
    });

export const MAX_IDEA_OPTIONS = 8;

export const newIdeaSchema = z.object({
    id: z.uuid().optional(),
    title: name,
    note: z.string().trim().max(200).default(""),
    options: z.array(z.string().trim().min(1).max(60)).max(MAX_IDEA_OPTIONS).default([]),
    multi: z.boolean().default(false),
});

export const newOptionSchema = z.object({ label: z.string().trim().min(1, "Type an option.").max(60) });

export const bookingFileSchema = z.object({ file: z.file() });

export const joinSchema = z
    .object({ memberId: z.uuid().optional(), name: name.max(40).optional() })
    .refine((join) => !(join.memberId && join.name), { message: "Pick a name or add a new one, not both." });

export const ideaPatchSchema = z.object({ closed: z.boolean() });

export const voteSchema = z.object({ optionId: z.uuid().nullable(), on: z.boolean().optional() });

export const friendExpenseSchema = z.object({
    name,
    amount: z.number().int().positive("Enter an amount above zero.").max(100_000_000),
    day: isoDate,
    sharedBy: z.array(z.uuid()).min(1, "Pick who it is for.").max(21),
});

export const lofitToggleSchema = z.object({ on: z.boolean() });

export const newExpenseSchema = z.object({
    id: z.uuid().optional(),
    kind: z.enum(["expense", "payment"]).default("expense"),
    name,
    amount: z.number().int().positive("Enter an amount above zero.").max(100_000_000),
    day: isoDate,
    paidBy: z.uuid(),
    sharedBy: z.array(z.uuid()).min(1, "Pick who it is for.").max(21),
});

export type NewTrip = z.input<typeof newTripSchema>;
export type NewPlanItem = z.input<typeof newPlanItemSchema>;
export type NewTodo = z.input<typeof newTodoSchema>;
export type DocumentPatch = z.input<typeof documentPatchSchema>;
export type NewDocument = z.input<typeof newDocumentSchema>;
export type NewExpense = z.input<typeof newExpenseSchema>;
export type TripPatch = z.input<typeof tripPatchSchema>;
export type NewIdea = z.input<typeof newIdeaSchema>;
export type FriendExpense = z.input<typeof friendExpenseSchema>;
