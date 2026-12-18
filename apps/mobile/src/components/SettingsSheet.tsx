import { signOut, useSession } from "@lovia/api";
import { useQueryClient } from "@tanstack/react-query";
import { StyleSheet, Text, View } from "react-native";
import { selectTrip } from "../selection";
import type { ThemePreference } from "../theme";
import { setThemePreference, space, useStyles, useThemePreference } from "../theme";
import { makeUi } from "../ui";
import { AppUpdate } from "./AppUpdate";
import { Button } from "./Button";
import { Choice } from "./Choice";
import { Sheet } from "./Sheet";

const THEMES: { value: ThemePreference; label: string }[] = [
    { value: "system", label: "System" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
];

export function SettingsSheet({ onClose }: { onClose: () => void }) {
    const ui = useStyles(makeUi);
    const client = useQueryClient();
    const session = useSession();
    const theme = useThemePreference();
    const user = session.data?.user;

    async function leave() {
        onClose();
        await signOut();
        selectTrip(null);
        client.clear();
    }

    return (
        <Sheet title="Settings" onClose={onClose}>
            <View style={styles.group}>
                <Text style={ui.kicker}>Theme</Text>
                <View style={ui.chipsWrap} accessibilityRole="radiogroup">
                    {THEMES.map((option) => (
                        <Choice
                            key={option.value}
                            label={option.label}
                            active={theme === option.value}
                            onPress={() => void setThemePreference(option.value)}
                        />
                    ))}
                </View>
            </View>

            <View style={styles.group}>
                <Text style={ui.kicker}>Account</Text>
                <View style={ui.row}>
                    <View style={ui.rowMain}>
                        <Text style={ui.rowTitle}>{user?.name ?? "Signed in"}</Text>
                        {user?.email && <Text style={ui.rowNote}>{user.email}</Text>}
                    </View>
                    <Button variant="secondary" label="Sign out" onPress={() => void leave()} />
                </View>
            </View>

            <View style={styles.group}>
                <Text style={ui.kicker}>App</Text>
                <AppUpdate />
            </View>
        </Sheet>
    );
}

const styles = StyleSheet.create({
    group: { gap: space[3] },
});
