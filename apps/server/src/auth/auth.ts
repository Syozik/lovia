import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins/bearer";
import { db } from "../db/client";
import { authAccounts, authSessions, authVerifications, users } from "../db/schema";
import { env } from "../env";

export const auth = betterAuth({
    appName: "lovia",
    secret: env.authSecret,
    baseURL: env.baseUrl,
    basePath: "/api/auth",
    trustedOrigins: env.trustedOrigins,
    database: drizzleAdapter(db, {
        provider: "pg",
        schema: {
            user: users,
            session: authSessions,
            account: authAccounts,
            verification: authVerifications,
        },
    }),
    session: { expiresIn: 90 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
    emailAndPassword: { enabled: true },
    user: { deleteUser: { enabled: true } },
    rateLimit: {
        customRules: {
            "/sign-in/email": { window: 60, max: 10 },
            "/sign-up/email": { window: 3600, max: 5 },
        },
    },
    advanced: {
        cookiePrefix: "lovia",
        database: { generateId: "uuid" },
        ipAddress: { ipAddressHeaders: [env.clientIpHeader] },
    },
    plugins: [bearer(), expo()],
});
