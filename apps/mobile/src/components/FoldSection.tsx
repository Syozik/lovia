import AsyncStorage from "@react-native-async-storage/async-storage";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

const KEY = "lovia-folded";
const listeners = new Set<() => void>();
let folded: string[] = [];

void AsyncStorage.getItem(KEY)
    .then((stored) => {
        const parsed: unknown = stored ? JSON.parse(stored) : [];
        if (!Array.isArray(parsed)) return;
        folded = parsed.filter((entry): entry is string => typeof entry === "string");
        listeners.forEach((listener) => listener());
    })
    .catch(() => undefined);

export function toggleFold(id: string) {
    folded = folded.includes(id) ? folded.filter((entry) => entry !== id) : [...folded, id];
    listeners.forEach((listener) => listener());
    void AsyncStorage.setItem(KEY, JSON.stringify(folded)).catch(() => undefined);
}

export function useFolded(id: string): boolean {
    return useSyncExternalStore(subscribe, () => folded.includes(id));
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

type Props = { id: string; label: ReactNode; action?: ReactNode; children: ReactNode };

export function FoldSection({ id, label, action, children }: Props) {
    const ui = useStyles(makeUi);
    const { colors } = useTheme();
    const isFolded = useFolded(id);
    const Chevron = isFolded ? ChevronRight : ChevronDown;

    return (
        <View style={ui.section}>
            <View style={ui.sectionHead}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: !isFolded }}
                    hitSlop={8}
                    style={styles.toggle}
                    onPress={() => toggleFold(id)}
                >
                    <Text style={[ui.kicker, ui.kickerAccent]}>{label}</Text>
                    <Chevron size={14} strokeWidth={1.5} color={colors.quiet} />
                </Pressable>
                {action}
            </View>
            {!isFolded && children}
        </View>
    );
}

const styles = StyleSheet.create({
    toggle: { flexDirection: "row", alignItems: "center", gap: 4 },
});
