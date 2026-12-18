import { lofitConnectUrl, useDisconnectLofit, useLofit, useLofitAccount, useTripLofit } from "@lovia/api";
import type { Trip } from "@lovia/domain";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { AppState, Switch, Text, View } from "react-native";
import { Button } from "../components/Button";
import { Choice } from "../components/Choice";
import { friendly, when } from "../format";
import { useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

export function LofitCard({ trip }: { trip: Trip }) {
    const ui = useStyles(makeUi);
    const { colors } = useTheme();
    const { data: lofit, refetch } = useLofit();
    const account = useLofitAccount();
    const track = useTripLofit(trip.id);
    const disconnect = useDisconnectLofit();
    const [leaving, setLeaving] = useState(false);
    const [opening, setOpening] = useState(false);
    const [failure, setFailure] = useState<string | null>(null);

    useEffect(() => {
        const subscription = AppState.addEventListener("change", (state) => {
            if (state === "active") void refetch();
        });
        return () => subscription.remove();
    }, [refetch]);

    if (!lofit?.available) return null;

    async function connect() {
        setOpening(true);
        setFailure(null);
        try {
            await WebBrowser.openBrowserAsync(await lofitConnectUrl());
            await refetch();
        } catch (error) {
            setFailure(error instanceof Error ? (friendly(error) ?? "") : "lofit could not be reached");
        }
        setOpening(false);
    }

    const error = failure ?? friendly(account.error) ?? friendly(track.error) ?? friendly(disconnect.error);

    return (
        <View style={ui.section}>
            <View style={ui.sectionHead}>
                <Text style={[ui.kicker, ui.kickerAccent]}>lofit</Text>
                {lofit.connected && !leaving && (
                    <Text style={ui.link} onPress={() => setLeaving(true)}>
                        Disconnect
                    </Text>
                )}
            </View>
            <View style={[ui.panel, ui.form]}>
                {!lofit.connected && (
                    <>
                        <Text style={ui.rowNote}>
                            {`Send this trip's expenses to lofit: your share lands in your spending, tagged "trips" and "${trip.name}", and what friends owe you shows as a shared expense.`}
                        </Text>
                        <Button label={opening ? "Opening lofit…" : "Connect lofit"} disabled={opening} onPress={() => void connect()} />
                        <Text style={ui.rowNote}>lofit opens in the browser. Allow it there, then come back here.</Text>
                    </>
                )}

                {lofit.connected && leaving && (
                    <>
                        <Text style={ui.rowNote}>
                            Disconnecting stops the sync for all your trips. What is already in lofit stays there and becomes
                            editable in lofit.
                        </Text>
                        <View style={ui.pair}>
                            <Button style={ui.pairItem} variant="secondary" label="Stay connected" onPress={() => setLeaving(false)} />
                            <Button
                                style={ui.pairItem}
                                variant="danger"
                                label="Disconnect"
                                disabled={disconnect.isPending}
                                onPress={() => disconnect.mutate(undefined, { onSuccess: () => setLeaving(false) })}
                            />
                        </View>
                    </>
                )}

                {lofit.connected && !leaving && (
                    <>
                        <View style={ui.fieldGroup}>
                            <Text style={ui.label}>What you pay is taken from</Text>
                            <View style={ui.chipsWrap} accessibilityRole="radiogroup">
                                {lofit.accounts.map((option) => (
                                    <Choice
                                        key={option.id}
                                        label={`${option.name} · ${option.currency}`}
                                        active={lofit.accountId === option.id}
                                        onPress={() => !account.isPending && account.mutate(option.id)}
                                    />
                                ))}
                            </View>
                            {lofit.accounts.length === 0 && <Text style={ui.rowNote}>No lofit accounts found.</Text>}
                            {!lofit.accountId && lofit.accounts.length > 0 && <Text style={ui.rowNote}>Pick a lofit account.</Text>}
                        </View>
                        <View style={ui.switchLine}>
                            <Text style={ui.rowTitle}>Track this trip in lofit</Text>
                            <Switch
                                value={trip.lofit !== null}
                                disabled={track.isPending || !lofit.accountId}
                                onValueChange={(on) => track.mutate(on)}
                                trackColor={{ true: colors.accent, false: colors.chip }}
                                thumbColor={colors.surface}
                            />
                        </View>
                        {trip.lofit && (
                            <View style={ui.switchLine}>
                                <Text style={[trip.lofit.error ? ui.error : ui.rowNote, ui.rowMain]}>
                                    {track.isPending
                                        ? "Syncing…"
                                        : trip.lofit.error
                                          ? `Not synced: ${trip.lofit.error}`
                                          : trip.lofit.syncedAt
                                            ? `Synced ${when(trip.lofit.syncedAt)}`
                                            : "Not synced yet"}
                                </Text>
                                {trip.lofit.error && !track.isPending && (
                                    <Text style={ui.link} onPress={() => track.mutate(true)}>
                                        Try again
                                    </Text>
                                )}
                            </View>
                        )}
                    </>
                )}

                {error && <Text style={ui.error}>{error}</Text>}
            </View>
        </View>
    );
}
