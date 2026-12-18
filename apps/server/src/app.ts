import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { auth } from "./auth/auth";
import { guardSignIn } from "./auth/lockout";
import { requireSession } from "./auth/session";
import type { AuthEnv } from "./auth/session";
import { connection } from "./db/client";
import { joinRoute } from "./routes/join";
import { lofitCallbackRoute, lofitRoute } from "./routes/lofit";
import { sharedRoute } from "./routes/shared";
import { tripsRoute } from "./routes/trips";

const resources = new Hono<AuthEnv>().use(requireSession).route("/trips", tripsRoute).route("/lofit", lofitRoute).route("/join", joinRoute);

export const app = new Hono()
    .basePath("/api")
    .post("/auth/sign-in/email", (c) => guardSignIn(c, auth.handler))
    .on(["GET", "POST"], "/auth/*", (c) => auth.handler(c.req.raw))
    .get("/health", async (c) => {
        await connection`select 1`;
        return c.json({ ok: true });
    })
    .route("/shared", sharedRoute)
    .route("/lofit", lofitCallbackRoute)
    .route("/", resources);

app.onError((error, c) => {
    if (error instanceof HTTPException) {
        return c.json({ error: error.message }, error.status);
    }
    console.error(error);
    return c.json({ error: "Internal server error" }, 500);
});

export type AppType = typeof app;
