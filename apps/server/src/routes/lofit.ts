import { zValidator } from "@hono/zod-validator";
import type { LofitStatus } from "@lovia/domain";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { AuthEnv } from "../auth/session";
import { db } from "../db/client";
import { lofitLinks } from "../db/schema";
import { env } from "../env";
import { accounts, connectUrl, disconnect, finishConnect, linkOf } from "../lofit";

export const lofitCallbackRoute = new Hono().get("/callback", async (c) => {
    const state = c.req.query("state");
    const code = c.req.query("code");
    const connected = state && code ? await finishConnect(state, code).catch(() => false) : false;
    return c.redirect(`${env.webUrl}/?lofit=${connected ? "connected" : "failed"}`);
});

export const lofitRoute = new Hono<AuthEnv>()
    .get("/", async (c) => {
        const off: LofitStatus = { available: env.lofitUrl !== null, connected: false, accountId: null, accounts: [] };
        if (!env.lofitUrl) return c.json(off);

        const link = await linkOf(c.var.userId);
        if (!link) return c.json(off);

        const list = await accounts(c.var.userId);
        if (list === null) return c.json(off);
        return c.json<LofitStatus>({ available: true, connected: true, accountId: link.accountId, accounts: list });
    })
    .post("/connect", async (c) => c.json({ url: await connectUrl(c.var.userId) }))
    .put(
        "/account",
        zValidator("json", z.object({ accountId: z.uuid() }), (result) => {
            if (!result.success) throw new HTTPException(400, { message: "Pick an account" });
        }),
        async (c) => {
            const { accountId } = c.req.valid("json");
            const list = await accounts(c.var.userId);
            if (!list?.some((account) => account.id === accountId)) {
                throw new HTTPException(400, { message: "That account is not in your lofit" });
            }
            await db.update(lofitLinks).set({ accountId }).where(eq(lofitLinks.userId, c.var.userId));
            return c.json({ accountId });
        },
    )
    .delete("/", async (c) => {
        await disconnect(c.var.userId);
        return c.json({ connected: false });
    });
