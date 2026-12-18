import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { app } from "./app";
import { env } from "./env";
import { rateLimit } from "./rateLimit";

const jsonLimit = bodyLimit({ maxSize: 8 * 1024 * 1024 });

export const server = new Hono()
    .use(logger((line, ...rest) => console.log(line.replace(/\/shared\/[\w-]+/, "/shared/…"), ...rest)))
    .use((c, next) => (/\/(documents|bookings\/read)$/.test(c.req.path) ? next() : jsonLimit(c, next)))
    .use(secureHeaders())
    .use(rateLimit)
    .route("/", app);

if (env.webRoot) {
    const root = env.webRoot;
    server.use("*", serveStatic({ root }));
    server.get("*", serveStatic({ path: `${root}/index.html` }));
}
