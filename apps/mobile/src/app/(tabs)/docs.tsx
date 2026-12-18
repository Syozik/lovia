import { useTrip } from "@lovia/api";
import type { DocKind, TripDocument } from "@lovia/domain";
import { audienceNote, documentNote, isImage } from "@lovia/view";
import { useRouter } from "expo-router";
import { ChevronDown, ChevronRight, FileText, Image as ImageIcon } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Button } from "../../components/Button";
import { Screen } from "../../components/Screen";
import { isOnPhone } from "../../documents";
import { useTripId } from "../../selection";
import { useStyles, useTheme } from "../../theme";
import { makeUi } from "../../ui";

const GROUPS: { kind: DocKind; label: string }[] = [
    { kind: "travel", label: "Travel" },
    { kind: "booking", label: "Bookings" },
    { kind: "personal", label: "Personal" },
];

export default function DocsScreen() {
    const ui = useStyles(makeUi);
    const { colors } = useTheme();
    const router = useRouter();
    const tripId = useTripId();
    const { data: trip } = useTrip(tripId);
    const [folded, setFolded] = useState<DocKind[]>([]);

    if (!trip) return <Screen tripName="…" tabs>{null}</Screen>;

    const add = () => router.push({ pathname: "/new-item", params: { kind: "doc" } });

    function row(document: TripDocument, index: number) {
        const Icon = isImage(document) ? ImageIcon : FileText;
        const kept = isOnPhone(tripId, document);
        return (
            <Pressable
                key={document.id}
                accessibilityRole="button"
                style={[ui.row, index > 0 && ui.rowDivider]}
                onPress={() => router.push({ pathname: "/document", params: { id: document.id } })}
            >
                <Icon size={18} strokeWidth={1.5} color={colors.accent} />
                <View style={ui.rowMain}>
                    <Text style={ui.rowTitle}>{document.name}</Text>
                    <Text style={ui.rowNote}>{documentNote(document)}</Text>
                    <Text style={ui.rowNote}>
                        {audienceNote(document.sharedWith, trip?.members ?? [])}
                        {kept ? " · On this phone" : ""}
                    </Text>
                </View>
            </Pressable>
        );
    }

    return (
        <Screen tripName={trip.name} tabs>
            <View style={ui.hero}>
                <Text style={ui.kicker}>Docs</Text>
                <Text style={ui.screenTitle}>
                    {trip.documents.length === 0
                        ? "No documents yet"
                        : `${trip.documents.length} ${trip.documents.length === 1 ? "document" : "documents"}`}
                </Text>
            </View>

            {trip.documents.length === 0 && (
                <View style={[ui.panel, ui.empty]}>
                    <Text style={ui.emptyText}>Tickets, booking confirmations, a passport scan. Opened once, they stay on this phone.</Text>
                </View>
            )}

            {GROUPS.map((group) => {
                const documents = trip.documents.filter((document) => document.kind === group.kind);
                if (documents.length === 0) return null;
                const open = !folded.includes(group.kind);
                const Chevron = open ? ChevronDown : ChevronRight;
                return (
                    <View key={group.kind} style={ui.section}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ expanded: open }}
                            hitSlop={8}
                            style={ui.sectionHead}
                            onPress={() =>
                                setFolded((current) =>
                                    current.includes(group.kind)
                                        ? current.filter((kind) => kind !== group.kind)
                                        : [...current, group.kind],
                                )
                            }
                        >
                            <Text style={[ui.kicker, ui.kickerAccent]}>
                                {group.label} · {documents.length}
                            </Text>
                            <Chevron size={16} strokeWidth={1.5} color={colors.quiet} />
                        </Pressable>
                        {open && <View style={ui.panel}>{documents.map(row)}</View>}
                    </View>
                );
            })}

            <Button label="Add a document" onPress={add} />
        </Screen>
    );
}
