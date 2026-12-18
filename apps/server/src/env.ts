declare const process: { env: Record<string, string | undefined> };

const production = process.env.NODE_ENV === "production";

function required(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is not set.`);
    return value;
}

function secret(name: string, devFallback: string): string {
    return production ? required(name) : (process.env[name] ?? devFallback);
}

const port = Number(process.env.PORT ?? 8788);

function baseUrl(): string {
    const configured = process.env.BASE_URL;
    if (configured?.startsWith("http")) return configured;
    if (production) throw new Error("BASE_URL must be the full https URL the app is served from.");
    return `http://localhost:${port}`;
}

const APP_ORIGINS = production ? ["lovia://"] : ["lovia://", "exp://"];

function origins(): string[] {
    const configured = process.env.TRUSTED_ORIGINS;
    const listed = configured
        ? configured.split(",").map((origin) => origin.trim())
        : production
          ? []
          : ["http://localhost:5174"];
    return [...listed, ...APP_ORIGINS];
}

export const env = {
    databaseUrl: required("DATABASE_URL"),
    port,
    baseUrl: baseUrl(),
    authSecret: secret("AUTH_SECRET", "lovia-development-secret-change-in-production"),
    trustedOrigins: origins(),
    devUserEmail: process.env.DEV_USER_EMAIL ?? "dev@lovia.local",
    devUserPassword: process.env.DEV_USER_PASSWORD ?? "lovia-dev-password",
    clientIpHeader: production ? required("CLIENT_IP_HEADER").toLowerCase() : (process.env.CLIENT_IP_HEADER ?? "cf-connecting-ip"),
    webRoot: process.env.WEB_ROOT,
    webUrl: (process.env.WEB_URL ?? (production ? baseUrl() : "http://localhost:5174")).replace(/\/$/, ""),
    lofitUrl: (process.env.LOFIT_URL ?? (production ? "" : "http://localhost:8787")).replace(/\/$/, "") || null,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    androidPackage: process.env.ANDROID_APP_PACKAGE ?? "app.lovia",
    androidFingerprints: (process.env.ANDROID_APP_FINGERPRINTS ?? "4C:D2:85:38:FF:E4:02:2E:F2:6C:77:B9:C6:44:80:DF:F1:E2:B6:C2:F5:84:D4:83:D3:01:9F:5F:22:56:C3:88").split(",").map((entry) => entry.trim()).filter(Boolean),
    uploadsDir: process.env.UPLOADS_DIR ?? "./uploads",
    migrationsDir: process.env.MIGRATIONS_DIR ?? "./drizzle",
    production,
};
