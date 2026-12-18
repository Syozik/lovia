export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8788").replace(/\/$/, "");
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? API_URL).replace(/\/$/, "");

export function friendUrl(token: string): string {
    return `${WEB_URL}/#/friend/${token}`;
}
