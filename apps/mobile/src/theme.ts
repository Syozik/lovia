import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMemo, useSyncExternalStore } from "react";
import { Appearance, useColorScheme } from "react-native";

export type Scheme = "light" | "dark";

export type ThemePreference = "system" | Scheme;

const THEME_KEY = "lovia-theme";

let preference: ThemePreference = "system";
const listeners = new Set<() => void>();

function applyPreference(next: ThemePreference): void {
    preference = next;
    Appearance.setColorScheme(next === "system" ? "unspecified" : next);
    listeners.forEach((listener) => listener());
}

void AsyncStorage.getItem(THEME_KEY)
    .catch(() => null)
    .then((stored) => {
        if (stored === "light" || stored === "dark") applyPreference(stored);
    });

export async function setThemePreference(next: ThemePreference): Promise<void> {
    applyPreference(next);
    if (next === "system") await AsyncStorage.removeItem(THEME_KEY);
    else await AsyncStorage.setItem(THEME_KEY, next);
}

export function useThemePreference(): ThemePreference {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => preference,
    );
}

export const lightColors = {
    bg: "#f6f7fc",
    surface: "#fdfdff",
    text: "#22242c",
    accent: "#096b62",
    accentStrong: "#06524b",
    accentSoft: "#d3efea",
    accentInk: "#06302c",
    danger: "#d1453b",
    warning: "#c27a12",
    divider: "rgba(34, 36, 44, 0.14)",
    hairline: "rgba(34, 36, 44, 0.07)",
    muted: "#7c8092",
    quiet: "#6e7284",
    subtle: "#8a8e9f",
    chip: "#e6e9f5",
    onAccent: "#ffffff",
    accentWash: "rgba(9, 107, 98, 0.14)",
    dangerEdge: "rgba(209, 69, 59, 0.35)",
    scrim: "rgba(20, 22, 30, 0.38)",
};

export type Colors = typeof lightColors;

export const darkColors: Colors = {
    bg: "#12131a",
    surface: "#1a1c25",
    text: "#e8eaf3",
    accent: "#3fb5a6",
    accentStrong: "#b3ddd6",
    accentSoft: "#06413b",
    accentInk: "#d3efea",
    danger: "#e5675d",
    warning: "#e0a33e",
    divider: "rgba(232, 234, 243, 0.12)",
    hairline: "rgba(232, 234, 243, 0.06)",
    muted: "#8a8ea0",
    quiet: "#a3a7b8",
    subtle: "#7d8194",
    chip: "#2a2d38",
    onAccent: "#06302c",
    accentWash: "rgba(63, 181, 166, 0.16)",
    dangerEdge: "rgba(229, 103, 93, 0.45)",
    scrim: "rgba(0, 0, 0, 0.55)",
};

export const palettes: Record<Scheme, Colors> = { light: lightColors, dark: darkColors };

export function useScheme(): Scheme {
    return useColorScheme() === "dark" ? "dark" : "light";
}

export function useTheme() {
    const scheme = useScheme();
    return useMemo(() => ({ scheme, colors: palettes[scheme] }), [scheme]);
}

const built = new WeakMap<object, Partial<Record<Scheme, unknown>>>();

export function useStyles<T>(factory: (colors: Colors) => T): T {
    const scheme = useScheme();
    let cache = built.get(factory);
    if (!cache) {
        cache = {};
        built.set(factory, cache);
    }
    if (!(scheme in cache)) cache[scheme] = factory(palettes[scheme]);
    return cache[scheme] as T;
}

export const fonts = {
    regular: "Geist_400Regular",
    medium: "Geist_500Medium",
    semibold: "Geist_600SemiBold",
};

export const space = {
    1: 2.8,
    2: 5.6,
    3: 8.4,
    4: 11.2,
    6: 16.8,
    8: 22.4,
};

export const radius = {
    sm: 4,
    md: 8,
    lg: 14,
};
