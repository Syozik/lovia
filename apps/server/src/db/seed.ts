import { eq } from "drizzle-orm";
import { auth } from "../auth/auth";
import { env } from "../env";
import { connection, db } from "./client";
import { expenseShares, expenses, planItems, todos, tripMembers, trips, users } from "./schema";

async function seed(): Promise<string> {
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, env.devUserEmail)).limit(1);
    if (existing) return `${env.devUserEmail} already exists, nothing seeded`;

    const { user } = await auth.api.signUpEmail({
        body: { name: "Sam", email: env.devUserEmail, password: env.devUserPassword },
    });

    const [trip] = await db
        .insert(trips)
        .values({ userId: user.id, name: "Lisbon", startsOn: "2027-01-15", endsOn: "2027-01-20", budget: 240000 })
        .returning();
    if (!trip) throw new Error("Seeding the trip returned no row.");

    const members = await db
        .insert(tripMembers)
        .values(
            ["Sam", "Anna", "Mark", "Iryna"].map((name, position) => ({
                tripId: trip.id,
                name,
                position,
                isOwner: position === 0,
            })),
        )
        .returning();

    await db.insert(planItems).values([
        { tripId: trip.id, day: "2027-01-15", time: "07:10", name: "Flight TP 1337 to Lisbon", note: "Terminal 1, gate opens 06:25", fixed: true },
        { tripId: trip.id, day: "2027-01-15", time: "15:00", name: "Check in at Alfama flat", note: "Rua dos Remédios 84", fixed: true },
        { tripId: trip.id, day: "2027-01-15", time: "20:00", name: "Dinner at Taberna da Rua", note: "Free cancellation until Thu", fixed: true },
        { tripId: trip.id, day: "2027-01-16", name: "Walk through Alfama to the viewpoint", note: "Where we meet if we split up" },
        { tripId: trip.id, day: "2027-01-17", time: "09:30", name: "Day trip to Sintra" },
    ]);

    await db.insert(todos).values([
        { tripId: trip.id, name: "Buy Pena Palace tickets", due: "2027-01-10", ownerId: members[1]?.id ?? null },
        { tripId: trip.id, name: "Check in online", due: "2027-01-14" },
        { tripId: trip.id, name: "Bring a power strip", done: true },
    ]);

    const everyone = members.map((member) => member.id);
    const [sam, anna] = everyone;
    if (sam && anna) {
        const spending = [
            { name: "Alfama flat, 5 nights", amount: 92000, day: "2026-12-02", paidBy: sam, sharedBy: everyone },
            { name: "Flights", amount: 18400, day: "2026-12-04", paidBy: sam, sharedBy: [sam] },
            { name: "Dinner deposit", amount: 6000, day: "2026-12-10", paidBy: anna, sharedBy: everyone },
        ];
        const created = await db
            .insert(expenses)
            .values(spending.map(({ sharedBy: _, ...expense }) => ({ tripId: trip.id, ...expense })))
            .returning({ id: expenses.id });
        await db.insert(expenseShares).values(
            created.flatMap((expense, index) =>
                (spending[index]?.sharedBy ?? []).map((memberId) => ({ expenseId: expense.id, memberId })),
            ),
        );
    }

    return `seeded ${env.devUserEmail} with a Lisbon trip`;
}

console.log(await seed());
await connection.end();
