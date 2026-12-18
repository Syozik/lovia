import { useTrip, useWarmTrips } from "@lovia/api";
import { Redirect, Tabs, usePathname, useRouter } from "expo-router";
import { CalendarDays, FileText, Luggage, Plus, Wallet } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReminders } from "../../reminders";
import { BlurTargetsProvider, TabBarBackground } from "../../tabBar";
import { TripIdContext, useSelectedTrip } from "../../selection";
import type { Colors } from "../../theme";
import { fonts, useStyles, useTheme } from "../../theme";
import { makeUi, TAB_BAR_HEIGHT } from "../../ui";

function icon(Icon: LucideIcon, colors: Colors) {
    return function TabIcon({ focused }: { focused: boolean }) {
        return <Icon size={20} strokeWidth={1.5} color={focused ? colors.accent : colors.muted} />;
    };
}

export default function TabsLayout() {
    const { colors } = useTheme();
    const styles = useStyles(makeStyles);
    const ui = useStyles(makeUi);
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const tripId = useSelectedTrip();
    const pathname = usePathname();
    const { data: trip } = useTrip(tripId ?? null);
    useWarmTrips();
    useReminders(trip);
    const adding = pathname === "/docs" ? "doc" : pathname === "/money" ? "expense" : "plan";

    if (tripId === undefined) {
        return (
            <View style={ui.centre}>
                <ActivityIndicator color={colors.accent} />
            </View>
        );
    }

    if (tripId === null) return <Redirect href="/trips" />;

    return (
        <TripIdContext.Provider value={tripId}>
            <BlurTargetsProvider>
            <Tabs
                key={tripId}
                screenOptions={{
                    headerShown: false,
                    animation: "shift",
                    sceneStyle: { backgroundColor: colors.bg },
                    tabBarActiveTintColor: colors.accent,
                    tabBarInactiveTintColor: colors.muted,
                    tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
                    tabBarStyle: {
                        position: "absolute",
                        height: TAB_BAR_HEIGHT + insets.bottom,
                        backgroundColor: "transparent",
                        borderTopColor: colors.hairline,
                        elevation: 0,
                    },
                    tabBarBackground: () => <TabBarBackground />,
                }}
            >
                <Tabs.Screen name="index" options={{ title: "Trip", tabBarIcon: icon(Luggage, colors) }} />
                <Tabs.Screen name="plan" options={{ title: "Plan", tabBarIcon: icon(CalendarDays, colors) }} />
                <Tabs.Screen
                    name="add"
                    options={{
                        title: "Add to the trip",
                        tabBarButton: () => (
                            <View style={styles.addSlot}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Add to the trip"
                                    onPress={() => router.push({ pathname: "/new-item", params: { kind: adding } })}
                                    style={({ pressed }) => [styles.add, pressed && styles.pressed]}
                                >
                                    <Plus size={22} strokeWidth={1.5} color={colors.accent} />
                                </Pressable>
                            </View>
                        ),
                    }}
                />
                <Tabs.Screen name="docs" options={{ title: "Docs", tabBarIcon: icon(FileText, colors) }} />
                <Tabs.Screen name="money" options={{ title: "Money", tabBarIcon: icon(Wallet, colors) }} />
            </Tabs>
            </BlurTargetsProvider>
        </TripIdContext.Provider>
    );
}

const makeStyles = (colors: Colors) =>
    StyleSheet.create({
        addSlot: { flex: 1, alignItems: "center", justifyContent: "center" },
        add: {
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.accentWash,
            borderWidth: 1,
            borderColor: colors.accent,
        },
        pressed: { opacity: 0.8 },
    });
