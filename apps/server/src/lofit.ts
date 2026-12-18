import type { LofitAccount, Trip } from "@lovia/domain";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { db } from "./db/client";
import { lofitClients, lofitLinks, lofitStates, trips } from "./db/schema";
import { env } from "./env";

const SCOPE = "offline_access lofit:trips";
const TIMEOUT_MS = 8000;

const redirectUri = `${env.webUrl}/api/lofit/callback`;
const encoder = new TextEncoder();

function lofit(): string {
    if (!env.lofitUrl) throw new HTTPException(404, { message: "lofit is not set up on this server" });
    return env.lofitUrl;
}

const endpoint = (name: string) => `${lofit()}/api/auth/oauth2/${name}`;
const resource = () => `${lofit()}/mcp`;

function base64url(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64url(text: string): Uint8Array<ArrayBuffer> {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

const random = (size: number) => base64url(crypto.getRandomValues(new Uint8Array(size)));

async function sealingKey() {
    const digest = await crypto.subtle.digest("SHA-256", encoder.encode(`${env.authSecret}:lofit-link`));
    return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function seal(text: string): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await sealingKey(), encoder.encode(text));
    return `${base64url(iv)}.${base64url(new Uint8Array(sealed))}`;
}

async function unseal(sealed: string): Promise<string> {
    const [iv, body] = sealed.split(".");
    if (!iv || !body) throw new Error("A stored lofit token is malformed.");
    const opened = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64url(iv) }, await sealingKey(), fromBase64url(body));
    return new TextDecoder().decode(opened);
}

async function clientId(): Promise<string> {
    const issuer = lofit();
    const [known] = await db.select().from(lofitClients).where(eq(lofitClients.issuer, issuer)).limit(1);
    if (known && known.redirectUri === redirectUri) return known.clientId;

    const response = await fetch(endpoint("register"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            client_name: "lovia",
            redirect_uris: [redirectUri],
            grant_types: ["authorization_code", "refresh_token"],
            response_types: ["code"],
            token_endpoint_auth_method: "none",
            scope: SCOPE,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const registered = (await response.json().catch(() => null)) as { client_id?: string } | null;
    if (!response.ok || !registered?.client_id) throw new HTTPException(502, { message: "lofit did not accept the connection" });

    await db
        .insert(lofitClients)
        .values({ issuer, redirectUri, clientId: registered.client_id })
        .onConflictDoUpdate({ target: lofitClients.issuer, set: { redirectUri, clientId: registered.client_id } });
    return registered.client_id;
}

export async function connectUrl(userId: string): Promise<string> {
    const state = random(24);
    const verifier = random(32);
    const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(verifier))));
    await db.insert(lofitStates).values({ state, userId, verifier });

    const url = new URL(endpoint("authorize"));
    url.search = new URLSearchParams({
        response_type: "code",
        client_id: await clientId(),
        redirect_uri: redirectUri,
        scope: SCOPE,
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
        resource: resource(),
    }).toString();
    return url.toString();
}

type Tokens = { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };

async function token(params: Record<string, string>): Promise<Tokens> {
    const response = await fetch(endpoint("token"), {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ ...params, client_id: await clientId(), resource: resource() }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return ((await response.json().catch(() => null)) as Tokens | null) ?? { error: "bad_response" };
}

const access = new Map<string, { token: string; until: number }>();

function remember(userId: string, tokens: Tokens): void {
    if (!tokens.access_token) return;
    access.set(userId, { token: tokens.access_token, until: Date.now() + ((tokens.expires_in ?? 300) - 30) * 1000 });
}

const STATE_TTL_MS = 10 * 60_000;

export async function finishConnect(state: string, code: string): Promise<boolean> {
    const [pending] = await db.delete(lofitStates).where(eq(lofitStates.state, state)).returning();
    if (!pending || Date.now() - pending.createdAt.getTime() > STATE_TTL_MS) return false;

    const tokens = await token({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: pending.verifier,
    });
    if (!tokens.refresh_token) return false;

    const refreshToken = await seal(tokens.refresh_token);
    await db
        .insert(lofitLinks)
        .values({ userId: pending.userId, refreshToken })
        .onConflictDoUpdate({ target: lofitLinks.userId, set: { refreshToken, accountId: null } });
    remember(pending.userId, tokens);
    return true;
}

export async function linkOf(userId: string) {
    const [link] = await db.select().from(lofitLinks).where(eq(lofitLinks.userId, userId)).limit(1);
    return link ?? null;
}

async function forget(userId: string): Promise<void> {
    access.delete(userId);
    await db.delete(lofitLinks).where(eq(lofitLinks.userId, userId));
    await db.update(trips).set({ lofitSync: false, lofitError: null }).where(eq(trips.userId, userId));
}

class Disconnected extends Error {}

async function accessToken(userId: string): Promise<string> {
    const cached = access.get(userId);
    if (cached && cached.until > Date.now()) return cached.token;

    const link = await linkOf(userId);
    if (!link) throw new Disconnected();

    const tokens = await token({ grant_type: "refresh_token", refresh_token: await unseal(link.refreshToken) });
    if (tokens.error === "invalid_grant") {
        await forget(userId);
        throw new Disconnected();
    }
    if (!tokens.access_token) throw new Error("lofit did not answer");
    if (tokens.refresh_token) {
        await db.update(lofitLinks).set({ refreshToken: await seal(tokens.refresh_token) }).where(eq(lofitLinks.userId, userId));
    }
    remember(userId, tokens);
    return tokens.access_token;
}

async function call(userId: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> {
    const send = async () =>
        fetch(`${lofit()}/api/link${path}`, {
            method: init.method ?? "GET",
            headers: {
                authorization: `Bearer ${await accessToken(userId)}`,
                ...(init.body === undefined ? {} : { "content-type": "application/json" }),
            },
            ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });

    const response = await send();
    if (response.status !== 401) return response;

    access.delete(userId);
    const again = await send();
    if (again.status === 401) {
        await forget(userId);
        throw new Disconnected();
    }
    return again;
}

export async function accounts(userId: string): Promise<LofitAccount[] | null> {
    try {
        const response = await call(userId, "/accounts");
        return response.ok ? ((await response.json()) as LofitAccount[]) : [];
    } catch (error) {
        if (error instanceof Disconnected) return null;
        console.warn("Could not list lofit accounts", error);
        return [];
    }
}

export async function disconnect(userId: string): Promise<void> {
    const link = await linkOf(userId);
    if (!link) return;

    const tracked = await db.select({ id: trips.id }).from(trips).where(eq(trips.userId, userId));
    try {
        for (const trip of tracked) await call(userId, `/trips/${trip.id}/release`, { method: "POST" });
        await fetch(endpoint("revoke"), {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ token: await unseal(link.refreshToken), client_id: await clientId() }),
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
    } catch (error) {
        console.warn("Could not tell lofit about the disconnect", error);
    }
    await forget(userId);
}

export async function release(userId: string, tripId: string): Promise<void> {
    try {
        await call(userId, `/trips/${tripId}/release`, { method: "POST" });
    } catch (error) {
        console.warn("Could not release the trip in lofit", error);
    }
}

const noon = (day: string) => `${day}T12:00:00.000Z`;

async function push(userId: string, trip: Trip): Promise<string | null> {
    const link = await linkOf(userId);
    if (!link) return "lofit is no longer connected";
    if (!link.accountId) return "Pick the lofit account you pay from";

    const response = await call(userId, `/trips/${trip.id}`, {
        method: "PUT",
        body: {
            name: trip.name,
            accountId: link.accountId,
            members: trip.members.map((member) => ({ id: member.id, name: member.name, self: member.isOwner })),
            expenses: trip.expenses
                .filter((expense) => expense.kind === "expense")
                .map((expense) => ({
                    id: expense.id,
                    name: expense.name,
                    amount: expense.amount,
                    paidBy: expense.paidBy,
                    shares: [...expense.sharedBy].sort(),
                    occurredAt: noon(expense.day),
                })),
            payments: trip.expenses
                .filter((expense) => expense.kind === "payment")
                .map((expense) => ({
                    id: expense.id,
                    from: expense.paidBy,
                    to: expense.sharedBy[0],
                    amount: expense.amount,
                    occurredAt: noon(expense.day),
                })),
        },
    });
    if (response.ok) return null;

    const failure = (await response.json().catch(() => null)) as { error?: string } | null;
    return failure?.error ?? `lofit answered ${response.status}`;
}

export async function syncTrip(userId: string, trip: Trip): Promise<void> {
    let error: string | null;
    try {
        error = await push(userId, trip);
    } catch (failure) {
        if (failure instanceof Disconnected) return;
        console.warn("Could not sync a trip to lofit", failure);
        error = "lofit could not be reached";
    }
    await db
        .update(trips)
        .set(error ? { lofitError: error } : { lofitError: null, lofitSyncedAt: new Date() })
        .where(eq(trips.id, trip.id));
}
