import { serve } from "@hono/node-server";
import { connection } from "./db/client";
import { diskStore } from "./diskStore";
import { env } from "./env";
import { server } from "./server";
import { configureFiles } from "./storage";

configureFiles(diskStore);

const listening = serve({ fetch: server.fetch, port: env.port }, (info) => {
    console.log(`lovia listening on http://localhost:${info.port}`);
});

const shutdown = () => {
    listening.close();
    void connection.end();
};

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
