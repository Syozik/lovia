import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { BookingDraft, Cents, DocKind } from "@lovia/domain";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { env } from "./env";

const MODEL = "claude-sonnet-5-5";

const SYSTEM = `You read travel bookings for a trip planning app: boarding passes, flight and train tickets, hotel and flat confirmations, car rental, event and museum tickets, restaurant reservations.

Return:
- name: a short name for the document as a traveller would file it, such as "Flight to Lisbon" or "Alfama flat confirmation". No booking codes.
- kind: "travel" for transport tickets and boarding passes, "booking" for stays, rentals, events and reservations, "personal" for identity or insurance documents.
- plan: the things that happen at a set time because of this booking, each with day (YYYY-MM-DD), time (HH:MM in local time, or null), name and a short note with the facts worth seeing at a glance (flight number, terminal, address, confirmation code). A return flight gives two entries; a stay gives a check-in and a check-out entry. Only include days inside the trip dates the user gives.
- total: the total price paid as a decimal number in euros when the document shows one in euros, otherwise null.
- paidOn: the day it was paid or booked (YYYY-MM-DD) when shown, otherwise null.

Return an empty plan and a best-effort name when the file is not a booking.`;

const extraction = z.object({
    name: z.string(),
    kind: z.enum(["travel", "booking", "personal"]),
    plan: z.array(z.object({ day: z.string(), time: z.string().nullable(), name: z.string(), note: z.string() })),
    total: z.number().nullable(),
    paidOn: z.string().nullable(),
});

let client: Anthropic | undefined;

function anthropic(): Anthropic {
    if (!env.anthropicApiKey) {
        throw new HTTPException(501, { message: "Reading bookings is not set up on this server" });
    }
    client ??= new Anthropic({ apiKey: env.anthropicApiKey });
    return client;
}

const isDay = (value: string | null): value is string =>
    value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

const isClock = (value: string | null): value is string => value !== null && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

type Booking = {
    data: string;
    mime: string;
    trip: { name: string; startsOn: string; endsOn: string };
    today: string;
};

export async function readBooking({ data, mime, trip, today }: Booking): Promise<BookingDraft> {
    const file: Anthropic.Beta.BetaContentBlockParam =
        mime === "application/pdf"
            ? { type: "document", source: { type: "base64", media_type: mime, data } }
            : { type: "image", source: { type: "base64", media_type: mime as "image/jpeg" | "image/png" | "image/webp", data } };

    const response = await anthropic().beta.messages.parse({
        model: MODEL,
        max_tokens: 4000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low", format: betaZodOutputFormat(extraction) },
        system: SYSTEM,
        messages: [
            {
                role: "user",
                content: [
                    file,
                    {
                        type: "text",
                        text: `Today is ${today}. The trip is "${trip.name}", from ${trip.startsOn} to ${trip.endsOn}.`,
                    },
                ],
            },
        ],
    });

    if (response.stop_reason === "refusal") throw new HTTPException(422, { message: "This file could not be read" });
    const found = response.parsed_output;
    if (!found) throw new HTTPException(502, { message: "Could not read this file" });

    const amount = found.total !== null && found.total > 0 ? Math.round(found.total * 100) : null;
    const name = found.name.trim().slice(0, 80) || "Document";
    return {
        name,
        kind: found.kind as DocKind,
        plan: found.plan
            .filter((item) => isDay(item.day) && item.day >= trip.startsOn && item.day <= trip.endsOn && item.name.trim())
            .slice(0, 8)
            .map((item) => ({
                day: item.day,
                time: isClock(item.time) ? item.time : null,
                name: item.name.trim().slice(0, 80),
                note: item.note.trim().slice(0, 200),
            })),
        expense: amount === null ? null : { name, amount: amount as Cents, day: isDay(found.paidOn) ? found.paidOn : today },
    };
}
