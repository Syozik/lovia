import type { Stay, Trip } from "@lovia/domain";
import { FoldSection } from "../components/FoldSection";
import { useRouter } from "expo-router";
import { MapPin } from "lucide-react-native";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { Colors } from "../theme";
import { fonts, useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

const FACTS: { key: keyof Stay; label: string }[] = [
    { key: "checkIn", label: "Check-in" },
    { key: "checkOut", label: "Check-out" },
    { key: "wifi", label: "Wifi" },
    { key: "doorCode", label: "Door code" },
];

function openInMaps(address: string): void {
    const query = encodeURIComponent(address);
    const web = `https://www.google.com/maps/search/?api=1&query=${query}`;
    const native = Platform.OS === "ios" ? `maps:?q=${query}` : `geo:0,0?q=${query}`;
    Linking.openURL(native).catch(() => Linking.openURL(web).catch(() => undefined));
}

export function StaySection({ trip }: { trip: Trip }) {
    const ui = useStyles(makeUi);
    const styles = useStyles(makeStyles);
    const { colors } = useTheme();
    const router = useRouter();
    const stay = trip.stay;
    const canEdit = trip.role === "owner";
    const facts = stay ? FACTS.filter((fact) => stay[fact.key]) : [];

    return (
        <FoldSection
            id="stay"
            empty={!stay}
            label="Stay"
            action={
                <>
                {canEdit && (
                    <Text style={ui.link} onPress={() => router.push("/stay")}>
                        {stay ? "Edit" : "Add details"}
                    </Text>
                )}
                </>
            }
        >
            {stay ? (
                <View style={[ui.panel, styles.card]}>
                    {stay.place !== "" && <Text style={ui.panelTitle}>{stay.place}</Text>}
                    {stay.address !== "" && (
                        <Pressable
                            accessibilityRole="link"
                            accessibilityLabel={`Open ${stay.address} in Maps`}
                            style={styles.address}
                            onPress={() => openInMaps(stay.address)}
                        >
                            <MapPin size={14} strokeWidth={1.5} color={colors.accent} />
                            <Text style={[ui.link, ui.rowMain]}>{stay.address}</Text>
                        </Pressable>
                    )}
                    {facts.length > 0 && (
                        <View style={styles.facts}>
                            {facts.map((fact) => (
                                <View key={fact.key} style={styles.fact}>
                                    <Text style={ui.rowNote}>{fact.label}</Text>
                                    <Text style={styles.value} selectable>
                                        {stay[fact.key]}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    )}
                    {stay.notes !== "" && <Text style={ui.rowNote}>{stay.notes}</Text>}
                </View>
            ) : (
                <View style={[ui.panel, ui.empty]}>
                    <Text style={ui.emptyText}>Address, check-in time, wifi and door code, in one place for everyone.</Text>
                </View>
            )}
        </FoldSection>
    );
}

const makeStyles = (colors: Colors) =>
    StyleSheet.create({
        card: { gap: 8 },
        address: { flexDirection: "row", alignItems: "center", gap: 6 },
        facts: { flexDirection: "row", flexWrap: "wrap", rowGap: 10 },
        fact: { width: "50%", gap: 2, paddingRight: 8 },
        value: { fontFamily: fonts.regular, fontSize: 14, color: colors.text },
    });
