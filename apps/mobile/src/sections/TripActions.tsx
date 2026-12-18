import { useArchiveTrip, useDeleteTrip, useLeaveTrip } from "@lovia/api";
import { FoldSection } from "../components/FoldSection";
import type { Trip } from "@lovia/domain";
import { useState } from "react";
import { Text, View } from "react-native";
import { Button } from "../components/Button";
import { forgetTrip } from "../documents";
import { friendly } from "../format";
import { clearReminders } from "../reminders";
import { selectTrip } from "../selection";
import { useStyles } from "../theme";
import { makeUi } from "../ui";

function LeaveTrip({ trip }: { trip: Trip }) {
    const ui = useStyles(makeUi);
    const leave = useLeaveTrip();
    const [confirming, setConfirming] = useState(false);
    const owner = trip.members.find((member) => member.isOwner)?.name ?? "the owner";

    return (
        <FoldSection id="actions" label="Settings" collapsed>
            {confirming ? (
                <View style={[ui.panel, ui.form]}>
                    <Text style={ui.rowNote}>
                        Leaving takes {trip.name} off your trips. What you added stays on the trip, and you can join again
                        with a link from {owner}.
                    </Text>
                    <View style={ui.pair}>
                        <Button style={ui.pairItem} variant="secondary" label="Stay" onPress={() => setConfirming(false)} />
                        <Button
                            style={ui.pairItem}
                            variant="danger"
                            label={leave.isPending ? "Leaving…" : "Leave"}
                            disabled={leave.isPending}
                            onPress={() => leave.mutate(trip.id, { onSuccess: () => selectTrip(null) })}
                        />
                    </View>
                </View>
            ) : (
                <Button variant="secondary" label="Leave this trip" onPress={() => setConfirming(true)} />
            )}
            <Text style={ui.rowNote}>{owner} runs this trip: dates, people and links are theirs to change.</Text>
            {leave.error && <Text style={ui.error}>{friendly(leave.error)}</Text>}
        </FoldSection>
    );
}

export function TripActions({ trip }: { trip: Trip }) {
    return trip.role === "owner" ? <OwnerActions trip={trip} /> : <LeaveTrip trip={trip} />;
}

function OwnerActions({ trip }: { trip: Trip }) {
    const ui = useStyles(makeUi);
    const archive = useArchiveTrip(trip.id);
    const remove = useDeleteTrip();
    const [confirming, setConfirming] = useState(false);
    const error = friendly(archive.error) ?? friendly(remove.error);

    return (
        <FoldSection id="actions" label="Settings" collapsed>
            {confirming ? (
                <View style={[ui.panel, ui.form]}>
                    <Text style={ui.rowNote}>
                        Deleting {trip.name} removes its plan, to-dos, documents and expenses for good, and its links stop working.
                        {trip.lofit ? " What is already in lofit stays there." : ""}
                    </Text>
                    <View style={ui.pair}>
                        <Button style={ui.pairItem} variant="secondary" label="Keep it" onPress={() => setConfirming(false)} />
                        <Button
                            style={ui.pairItem}
                            variant="danger"
                            label={remove.isPending ? "Deleting…" : "Delete for good"}
                            disabled={remove.isPending}
                            onPress={() =>
                                remove.mutate(trip.id, {
                                    onSuccess: () => {
                                        forgetTrip(trip.id);
                                        void clearReminders(trip.id);
                                        selectTrip(null);
                                    },
                                })
                            }
                        />
                    </View>
                </View>
            ) : (
                <View style={ui.pair}>
                    <Button
                        style={ui.pairItem}
                        variant="secondary"
                        label={trip.archived ? "Unarchive" : "Archive"}
                        disabled={archive.isPending}
                        onPress={() => archive.mutate(!trip.archived, { onSuccess: (next) => next.archived && selectTrip(null) })}
                    />
                    <Button style={ui.pairItem} variant="danger" label="Delete" onPress={() => setConfirming(true)} />
                </View>
            )}
            {trip.archived && !confirming && (
                <Text style={ui.rowNote}>Archived: hidden from your trips list and the trip menu.</Text>
            )}
            {error && <Text style={ui.error}>{error}</Text>}
        </FoldSection>
    );
}
