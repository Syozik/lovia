import AsyncStorage from "@react-native-async-storage/async-storage";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { useEffect, useRef, useSyncExternalStore } from "react";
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

const thisVisit = new Map<string, boolean>();

function isFolded(id: string, empty: boolean): boolean {
    return thisVisit.get(id) ?? (empty || folded.includes(id));
}

function toggleFold(id: string, empty: boolean) {
    const next = !isFolded(id, empty);
    thisVisit.set(id, next);
    if (!empty) {
        folded = next ? [...folded.filter((entry) => entry !== id), id] : folded.filter((entry) => entry !== id);
        void AsyncStorage.setItem(KEY, JSON.stringify(folded)).catch(() => undefined);
    }
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

type Props = { id: string; label: ReactNode; empty?: boolean; collapsed?: boolean; action?: ReactNode; children: ReactNode };

export function FoldSection({ id, label, empty: isEmpty = false, collapsed = false, action, children }: Props) {
    const empty = isEmpty || collapsed;
    const ui = useStyles(makeUi);
    const { colors } = useTheme();
    const closed = useSyncExternalStore(subscribe, () => isFolded(id, empty));
    const wasEmpty = useRef(empty);

    useEffect(() => {
        if (wasEmpty.current && !empty) thisVisit.delete(id);
        wasEmpty.current = empty;
    }, [empty, id]);
    const Chevron = closed ? ChevronRight : ChevronDown;

    return (
        <View style={ui.section}>
            <View style={ui.sectionHead}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: !closed }}
                    hitSlop={8}
                    style={styles.toggle}
                    onPress={() => toggleFold(id, empty)}
                >
                    <Text style={[ui.kicker, ui.kickerAccent]}>{label}</Text>
                    <Chevron size={14} strokeWidth={1.5} color={colors.quiet} />
                </Pressable>
                {action}
            </View>
            {!closed && children}
        </View>
    );
}

const styles = StyleSheet.create({
    toggle: { flexDirection: "row", alignItems: "center", gap: 4 },
});
