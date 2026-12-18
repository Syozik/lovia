import "../session";

import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { useSession } from "@lovia/api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import type { Theme } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useMemo } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });

const SHEET = { presentation: "transparentModal", animation: "none", contentStyle: { backgroundColor: "transparent" } } as const;

function Routes() {
    const { colors } = useTheme();
    const ui = useStyles(makeUi);
    const session = useSession();

    if (session.isPending) {
        return (
            <View style={ui.centre}>
                <ActivityIndicator color={colors.accent} />
            </View>
        );
    }

    const open = Boolean(session.data);

    return (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Protected guard={open}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="trips" />
                <Stack.Screen name="new-trip" options={SHEET} />
                <Stack.Screen name="new-item" options={SHEET} />
                <Stack.Screen name="document" options={SHEET} />
                <Stack.Screen name="edit-trip" options={SHEET} />
                <Stack.Screen name="stay" options={SHEET} />
                <Stack.Screen name="new-idea" options={SHEET} />
            </Stack.Protected>
            <Stack.Screen name="friend/[token]" />
            <Stack.Protected guard={!open}>
                <Stack.Screen name="sign-in" />
            </Stack.Protected>
        </Stack>
    );
}

export default function RootLayout() {
    const { scheme, colors } = useTheme();
    const ui = useStyles(makeUi);
    const [fontsLoaded] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold });
    const navigationTheme = useMemo<Theme>(() => {
        const base = scheme === "dark" ? DarkTheme : DefaultTheme;
        return {
            ...base,
            colors: {
                ...base.colors,
                primary: colors.accent,
                background: colors.bg,
                card: colors.surface,
                text: colors.text,
                border: colors.divider,
                notification: colors.danger,
            },
        };
    }, [scheme, colors]);

    useEffect(() => {
        void SystemUI.setBackgroundColorAsync(colors.bg);
    }, [colors.bg]);

    return (
        <GestureHandlerRootView style={ui.fill}>
            <SafeAreaProvider>
                <ThemeProvider value={navigationTheme}>
                    <StatusBar style="auto" />
                    <QueryClientProvider client={client}>
                        {fontsLoaded ? <Routes /> : <View style={ui.centre} />}
                    </QueryClientProvider>
                </ThemeProvider>
            </SafeAreaProvider>
        </GestureHandlerRootView>
    );
}
