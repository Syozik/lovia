import { useDeleteDocument, useShareDocument, useTrip } from "@lovia/api";
import type { Audience, TripDocument } from "@lovia/domain";
import { documentNote, isImage } from "@lovia/view";
import type { File } from "expo-file-system";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import Pdf from "react-native-pdf";
import { AudiencePicker } from "../components/AudiencePicker";
import { Button } from "../components/Button";
import { fetchDocument, forgetDocument, isOnPhone, openDocument, shareDocument } from "../documents";
import { friendly } from "../format";
import { useSelectedTrip } from "../selection";
import type { Colors } from "../theme";
import { radius, useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";
import { SheetScreen } from "../components/Sheet";

function Viewer({ tripId, document, groupLink, onDone }: { tripId: string; document: TripDocument; groupLink: boolean; onDone: () => void }) {
    const ui = useStyles(makeUi);
    const styles = useStyles(makeStyles);
    const { colors } = useTheme();
    const { data: trip } = useTrip(tripId);
    const share = useShareDocument(tripId);
    const remove = useDeleteDocument(tripId);
    const [file, setFile] = useState<File | null>(null);
    const [failed, setFailed] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [unreadable, setUnreadable] = useState(false);
    const [pageCount, setPageCount] = useState<number | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const image = isImage(document);
    const { id, mime, name } = document;
    const error = problem ?? friendly(share.error) ?? friendly(remove.error);

    useEffect(() => {
        let live = true;
        fetchDocument(tripId, { id, mime, name })
            .then((fetched) => live && setFile(fetched))
            .catch(() => live && setFailed(true));
        return () => {
            live = false;
        };
    }, [tripId, id, mime, name]);

    function run(action: (target: File) => Promise<void>) {
        if (!file) return;
        setProblem(null);
        action(file).catch(() => setProblem("No app on this phone could open it."));
    }

    function setAudience(sharedWith: Audience) {
        share.mutate({ documentId: document.id, sharedWith });
    }

    return (
        <>
            <View style={ui.hero}>
                <Text style={ui.screenTitle}>{document.name}</Text>
                <Text style={ui.quiet}>{documentNote(document)}</Text>
                {(file !== null || isOnPhone(tripId, document)) && <Text style={ui.accentNote}>On this phone, opens offline</Text>}
            </View>

            {image && file && (
                <Pressable accessibilityRole="imagebutton" accessibilityLabel={`Open ${document.name}`} onPress={() => run((target) => openDocument(target, document))}>
                    <Image source={{ uri: file.uri }} style={styles.preview} resizeMode="contain" />
                </Pressable>
            )}
            {!image && file && !unreadable && (
                <View style={styles.pdf}>
                    <Pdf
                        source={{ uri: file.uri }}
                        style={styles.pdfPages}
                        fitPolicy={0}
                        spacing={8}
                        trustAllCerts={false}
                        onLoadComplete={(pages) => setPageCount(pages)}
                        onError={() => setUnreadable(true)}
                    />
                </View>
            )}
            {!image && file && !unreadable && pageCount !== null && pageCount > 1 && (
                <Text style={ui.rowNote}>{pageCount} pages · scroll to read</Text>
            )}
            {unreadable && (
                <View style={[ui.panel, ui.empty]}>
                    <Text style={ui.emptyText}>No preview for this file. Open it in another app.</Text>
                </View>
            )}
            {!file && !failed && (
                <View style={[ui.panel, ui.empty]}>
                    <ActivityIndicator color={colors.accent} />
                </View>
            )}
            {failed && (
                <View style={[ui.panel, ui.empty]}>
                    <Text style={ui.emptyText}>This document is not on this phone yet. Connect to load it once.</Text>
                </View>
            )}

            <View style={ui.pair}>
                <Button
                    style={ui.pairItem}
                    label="Open"
                    disabled={!file}
                    onPress={() => run((target) => openDocument(target, document))}
                />
                <Button
                    style={ui.pairItem}
                    variant="secondary"
                    label="Share or save"
                    disabled={!file}
                    onPress={() => run((target) => shareDocument(target, document))}
                />
            </View>

            {trip && document.mine && (
                <AudiencePicker
                    key={document.id}
                    members={trip.members}
                    groupLink={groupLink}
                    value={document.sharedWith}
                    onChange={setAudience}
                />
            )}

            {error && <Text style={ui.error}>{error}</Text>}

            {confirming ? (
                <View style={[ui.panel, ui.form]}>
                    <Text style={ui.rowNote}>
                        Deleting {document.name} removes it for everyone it was shared with. This cannot be undone.
                    </Text>
                    <View style={ui.pair}>
                        <Button style={ui.pairItem} variant="secondary" label="Keep it" onPress={() => setConfirming(false)} />
                        <Button
                            style={ui.pairItem}
                            variant="danger"
                            label={remove.isPending ? "Deleting…" : "Delete for good"}
                            disabled={remove.isPending}
                            onPress={() =>
                                remove.mutate(document.id, {
                                    onSuccess: () => {
                                        forgetDocument(tripId, document);
                                        onDone();
                                    },
                                })
                            }
                        />
                    </View>
                </View>
            ) : (
                document.mine && <Button variant="danger" label="Delete" onPress={() => setConfirming(true)} />
            )}
        </>
    );
}

export default function DocumentScreen() {
    const ui = useStyles(makeUi);
    const router = useRouter();
    const params = useLocalSearchParams<{ id?: string }>();
    const tripId = useSelectedTrip();
    const { data: trip } = useTrip(tripId ?? null);
    const document = trip?.documents.find((entry) => entry.id === params.id);
    const done = () => router.back();

    return (
        <SheetScreen title={document?.name ?? "Document"}>
                {trip && tripId && document && (
                    <Viewer key={document.id} tripId={tripId} document={document} groupLink={trip.link !== null} onDone={done} />
                )}
                {trip && !document && <Text style={ui.emptyText}>This document is no longer on the trip.</Text>}
            </SheetScreen>
    );
}

const makeStyles = (colors: Colors) =>
    StyleSheet.create({
        preview: {
            width: "100%",
            height: 360,
            borderRadius: radius.lg,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.hairline,
        },
        pdf: {
            height: 420,
            borderRadius: radius.lg,
            overflow: "hidden",
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.hairline,
        },
        pdfPages: { flex: 1, backgroundColor: colors.surface },
    });
