import { signIn, signUp } from "@lovia/api";
import { Eye, EyeOff } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import type { Colors } from "../theme";
import { fonts, space, useStyles, useTheme } from "../theme";

const MIN_PASSWORD = 8;

export default function SignInScreen() {
    const { colors } = useTheme();
    const styles = useStyles(makeStyles);
    const [joining, setJoining] = useState(false);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [visible, setVisible] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    const short = password.length > 0 && password.length < MIN_PASSWORD;
    const blocked = pending || !email.trim() || password.length < MIN_PASSWORD || (joining && !name.trim());

    async function submit() {
        if (blocked) return;

        setPending(true);
        setError(null);
        try {
            if (joining) await signUp(name.trim(), email.trim(), password);
            else await signIn(email.trim(), password);
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : "Something went wrong.");
        } finally {
            setPending(false);
        }
    }

    const Toggle = visible ? EyeOff : Eye;

    return (
        <SafeAreaView style={styles.screen}>
            <KeyboardAvoidingView style={styles.screen} behavior="padding">
                <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                    <View style={styles.head}>
                        <Text style={styles.wordmark}>lovia</Text>
                        <Text style={styles.note}>
                            {joining ? "Everything for the trip, in one place." : "Welcome back."}
                        </Text>
                    </View>

                    {joining && <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" />}

                    <Field
                        label="Email"
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                    />

                    <Field
                        label="Password"
                        value={password}
                        onChangeText={setPassword}
                        autoCapitalize="none"
                        secureTextEntry={!visible}
                        hint={joining && short ? `At least ${MIN_PASSWORD} characters.` : undefined}
                        trailing={
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={visible ? "Hide password" : "Show password"}
                                hitSlop={8}
                                onPress={() => setVisible(!visible)}
                            >
                                <Toggle size={16} color={colors.muted} />
                            </Pressable>
                        }
                    />

                    {error && <Text style={styles.error}>{error}</Text>}

                    <Button
                        label={pending ? "One moment…" : joining ? "Create account" : "Sign in"}
                        disabled={blocked}
                        onPress={() => void submit()}
                    />
                    <Button
                        variant="ghost"
                        label={joining ? "I already have an account" : "Create an account"}
                        onPress={() => {
                            setJoining(!joining);
                            setError(null);
                        }}
                    />
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const makeStyles = (colors: Colors) =>
    StyleSheet.create({
        screen: { flex: 1, backgroundColor: colors.bg },
        content: { flexGrow: 1, justifyContent: "center", padding: 24, gap: space[6] },
        head: { gap: 4, marginBottom: space[2] },
        wordmark: { fontFamily: fonts.semibold, fontSize: 24, letterSpacing: -0.5, color: colors.text },
        note: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.quiet },
        error: { fontFamily: fonts.regular, fontSize: 12, color: colors.danger },
    });
