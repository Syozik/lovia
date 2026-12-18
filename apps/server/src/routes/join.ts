import { zValidator } from "@hono/zod-validator";
import { MAX_MEMBERS, joinSchema } from "@lovia/domain/schemas";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AuthEnv } from "../auth/session";
import { db } from "../db/client";
import { tripMembers } from "../db/schema";
import { invalidBody } from "../http";
import { visitor } from "./shared";

export const joinRoute = new Hono<AuthEnv>().post(
    "/:token",
    zValidator("json", joinSchema, (result, c) => {
        if (!result.success) return invalidBody(c, result.error.issues);
    }),
    async (c) => {
        const who = await visitor(c.req.param("token"));
        const userId = c.var.userId;
        const { memberId, name } = c.req.valid("json");
        const members = await db.select().from(tripMembers).where(eq(tripMembers.tripId, who.tripId));

        if (members.some((member) => member.userId === userId)) return c.json({ tripId: who.tripId });

        const wanted = who.memberId ?? memberId;
        if (wanted) {
            const member = members.find((entry) => entry.id === wanted && !entry.isOwner);
            if (!member) throw new HTTPException(400, { message: "That person is not on this trip" });
            if (member.userId !== null) throw new HTTPException(409, { message: `${member.name} has already joined` });
            const claimed = await db
                .update(tripMembers)
                .set({ userId })
                .where(and(eq(tripMembers.id, member.id), eq(tripMembers.tripId, who.tripId)))
                .returning({ id: tripMembers.id });
            if (claimed.length === 0) throw new HTTPException(409, { message: `${member.name} has already joined` });
            return c.json({ tripId: who.tripId }, 201);
        }

        const added = (name ?? c.var.userName).trim();
        if (members.length >= MAX_MEMBERS) throw new HTTPException(400, { message: "This trip is full" });
        if (members.some((member) => member.name.toLowerCase() === added.toLowerCase())) {
            throw new HTTPException(400, { message: `${added} is already on this trip. Pick that name to join as them.` });
        }
        const position = Math.max(...members.map((member) => member.position)) + 1;
        await db.insert(tripMembers).values({ tripId: who.tripId, name: added, position, userId });
        return c.json({ tripId: who.tripId }, 201);
    },
);
