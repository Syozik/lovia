import type { Cents, DocKind, ExpenseKind, Stay } from "@lovia/domain";
import { bigint, boolean, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";

const money = (name: string) => bigint(name, { mode: "number" }).$type<Cents>();

const instant = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

const day = (name: string) => date(name, { mode: "string" });

export const users = pgTable("users", {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    createdAt: instant("created_at").notNull().defaultNow(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
});

export const authSessions = pgTable(
    "auth_sessions",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        token: text("token").notNull().unique(),
        expiresAt: instant("expires_at").notNull(),
        ipAddress: text("ip_address"),
        userAgent: text("user_agent"),
        createdAt: instant("created_at").notNull().defaultNow(),
        updatedAt: instant("updated_at").notNull().defaultNow(),
    },
    (table) => [index("auth_sessions_user_idx").on(table.userId)],
);

export const authAccounts = pgTable(
    "auth_accounts",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        accountId: text("account_id").notNull(),
        providerId: text("provider_id").notNull(),
        password: text("password"),
        accessToken: text("access_token"),
        refreshToken: text("refresh_token"),
        idToken: text("id_token"),
        accessTokenExpiresAt: instant("access_token_expires_at"),
        refreshTokenExpiresAt: instant("refresh_token_expires_at"),
        scope: text("scope"),
        createdAt: instant("created_at").notNull().defaultNow(),
        updatedAt: instant("updated_at").notNull().defaultNow(),
    },
    (table) => [
        unique("auth_accounts_provider_unique").on(table.providerId, table.accountId),
        index("auth_accounts_user_idx").on(table.userId),
    ],
);

export const authVerifications = pgTable(
    "auth_verifications",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        identifier: text("identifier").notNull(),
        value: text("value").notNull(),
        expiresAt: instant("expires_at").notNull(),
        createdAt: instant("created_at").notNull().defaultNow(),
        updatedAt: instant("updated_at").notNull().defaultNow(),
    },
    (table) => [index("auth_verifications_identifier_idx").on(table.identifier)],
);

export const trips = pgTable(
    "trips",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        startsOn: day("starts_on").notNull(),
        endsOn: day("ends_on").notNull(),
        budget: money("budget"),
        linkToken: text("link_token").unique(),
        archivedAt: instant("archived_at"),
        stay: jsonb("stay").$type<Stay>(),
        lofitSync: boolean("lofit_sync").notNull().default(false),
        lofitSyncedAt: instant("lofit_synced_at"),
        lofitError: text("lofit_error"),
        createdAt: instant("created_at").notNull().defaultNow(),
    },
    (table) => [index("trips_user_idx").on(table.userId)],
);

const trip = () =>
    uuid("trip_id")
        .notNull()
        .references(() => trips.id, { onDelete: "cascade" });

export const tripMembers = pgTable(
    "trip_members",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        tripId: trip(),
        name: text("name").notNull(),
        isOwner: boolean("is_owner").notNull().default(false),
        position: integer("position").notNull(),
        linkToken: text("link_token").unique(),
        userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    },
    (table) => [
        index("trip_members_trip_idx").on(table.tripId),
        index("trip_members_user_idx").on(table.userId),
        uniqueIndex("trip_members_trip_user_idx").on(table.tripId, table.userId),
    ],
);

export const planItems = pgTable(
    "plan_items",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        tripId: trip(),
        day: day("day").notNull(),
        time: text("time"),
        name: text("name").notNull(),
        note: text("note").notNull().default(""),
        fixed: boolean("fixed").notNull().default(false),
        documentId: uuid("document_id"),
        createdAt: instant("created_at").notNull().defaultNow(),
    },
    (table) => [index("plan_items_trip_idx").on(table.tripId)],
);

export const todos = pgTable(
    "todos",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        tripId: trip(),
        name: text("name").notNull(),
        due: day("due"),
        ownerId: uuid("owner_id").references(() => tripMembers.id, { onDelete: "set null" }),
        shared: boolean("shared").notNull().default(true),
        done: boolean("done").notNull().default(false),
        createdAt: instant("created_at").notNull().defaultNow(),
    },
    (table) => [index("todos_trip_idx").on(table.tripId)],
);

export const documents = pgTable(
    "documents",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        tripId: trip(),
        name: text("name").notNull(),
        kind: text("kind").$type<DocKind>().notNull(),
        mime: text("mime").notNull(),
        size: integer("size").notNull(),
        sharedWithAll: boolean("shared_with_all").notNull().default(false),
        addedBy: uuid("added_by").references(() => tripMembers.id, { onDelete: "cascade" }),
        createdAt: instant("created_at").notNull().defaultNow(),
    },
    (table) => [index("documents_trip_idx").on(table.tripId)],
);

export const expenses = pgTable(
    "expenses",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        tripId: trip(),
        kind: text("kind").$type<ExpenseKind>().notNull().default("expense"),
        name: text("name").notNull(),
        amount: money("amount").notNull(),
        day: day("day").notNull(),
        paidBy: uuid("paid_by")
            .notNull()
            .references(() => tripMembers.id, { onDelete: "cascade" }),
        addedBy: uuid("added_by").references(() => tripMembers.id, { onDelete: "set null" }),
        createdAt: instant("created_at").notNull().defaultNow(),
    },
    (table) => [index("expenses_trip_idx").on(table.tripId)],
);

export const expenseShares = pgTable(
    "expense_shares",
    {
        expenseId: uuid("expense_id")
            .notNull()
            .references(() => expenses.id, { onDelete: "cascade" }),
        memberId: uuid("member_id")
            .notNull()
            .references(() => tripMembers.id, { onDelete: "cascade" }),
    },
    (table) => [primaryKey({ columns: [table.expenseId, table.memberId] })],
);

export const documentShares = pgTable(
    "document_shares",
    {
        documentId: uuid("document_id")
            .notNull()
            .references(() => documents.id, { onDelete: "cascade" }),
        memberId: uuid("member_id")
            .notNull()
            .references(() => tripMembers.id, { onDelete: "cascade" }),
    },
    (table) => [primaryKey({ columns: [table.documentId, table.memberId] })],
);

export const lofitClients = pgTable("lofit_clients", {
    issuer: text("issuer").primaryKey(),
    redirectUri: text("redirect_uri").notNull(),
    clientId: text("client_id").notNull(),
});

export const lofitStates = pgTable("lofit_states", {
    state: text("state").primaryKey(),
    userId: uuid("user_id")
        .notNull()
        .references(() => users.id, { onDelete: "cascade" }),
    verifier: text("verifier").notNull(),
    createdAt: instant("created_at").notNull().defaultNow(),
});

export const lofitLinks = pgTable("lofit_links", {
    userId: uuid("user_id")
        .primaryKey()
        .references(() => users.id, { onDelete: "cascade" }),
    refreshToken: text("refresh_token").notNull(),
    accountId: uuid("account_id"),
    createdAt: instant("created_at").notNull().defaultNow(),
});

export const ideas = pgTable(
    "ideas",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        tripId: trip(),
        title: text("title").notNull(),
        note: text("note").notNull().default(""),
        closed: boolean("closed").notNull().default(false),
        multi: boolean("multi").notNull().default(false),
        createdAt: instant("created_at").notNull().defaultNow(),
    },
    (table) => [index("ideas_trip_idx").on(table.tripId)],
);

export const ideaOptions = pgTable(
    "idea_options",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        ideaId: uuid("idea_id")
            .notNull()
            .references(() => ideas.id, { onDelete: "cascade" }),
        label: text("label").notNull(),
        position: integer("position").notNull(),
    },
    (table) => [index("idea_options_idea_idx").on(table.ideaId)],
);

export const ideaVotes = pgTable(
    "idea_votes",
    {
        ideaId: uuid("idea_id")
            .notNull()
            .references(() => ideas.id, { onDelete: "cascade" }),
        memberId: uuid("member_id")
            .notNull()
            .references(() => tripMembers.id, { onDelete: "cascade" }),
        optionId: uuid("option_id")
            .notNull()
            .references(() => ideaOptions.id, { onDelete: "cascade" }),
    },
    (table) => [primaryKey({ columns: [table.ideaId, table.memberId, table.optionId] })],
);
