import { File as StoredFile } from "expo-file-system";
import { newId, useAddDocument, useAddExpense, useAddPlanItem, useReadBooking } from "@lovia/api";
import type { Audience, BookingDraft, DocKind, Trip } from "@lovia/domain";
import { fileSize, longDay, money } from "@lovia/view";
import * as DocumentPicker from "expo-document-picker";
import { FileUp } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AudiencePicker } from "../components/AudiencePicker";
import { Button } from "../components/Button";
import { Choice } from "../components/Choice";
import { Field } from "../components/Field";
import { keepCopy } from "../documents";
import { friendly } from "../format";
import { useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

const KINDS: { kind: DocKind; label: string }[] = [
    { kind: "travel", label: "Travel" },
    { kind: "booking", label: "Booking" },
    { kind: "personal", label: "Personal" },
];

const MAX_BYTES = 15 * 1024 * 1024;

type Picked = { uri: string; name: string; type: string; size: number | null };

function mimeOf(name: string, given: string | undefined): string {
    if (given && given !== "application/octet-stream") return given;
    const extension = name.split(".").pop()?.toLowerCase();
    if (extension === "pdf") return "application/pdf";
    if (extension === "png") return "image/png";
    if (extension === "webp") return "image/webp";
    return "image/jpeg";
}

export function DocForm({ trip, onDone }: { trip: Trip; onDone: () => void }) {
    const ui = useStyles(makeUi);
    const { colors } = useTheme();
    const add = useAddDocument(trip.id);
    const addPlan = useAddPlanItem(trip.id);
    const addExpense = useAddExpense(trip.id);
    const read = useReadBooking(trip.id);
    const owner = trip.members.find((member) => member.isMe);
    const [file, setFile] = useState<Picked | null>(null);
    const [name, setName] = useState("");
    const [kind, setKind] = useState<DocKind>("travel");
    const [sharedWith, setSharedWith] = useState<Audience>([]);
    const [draft, setDraft] = useState<BookingDraft | null>(null);
    const [skipped, setSkipped] = useState<string[]>([]);
    const [failure, setFailure] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const tooBig = file !== null && file.size !== null && file.size > MAX_BYTES;
    const busy = saving || add.isPending;
    const blocked = busy || !file || tooBig || !name.trim();
    const error = failure ?? friendly(add.error) ?? friendly(read.error);

    async function choose() {
        setFailure(null);
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
                copyToCacheDirectory: true,
            });
            const asset = result.canceled ? null : result.assets[0];
            if (!asset) return;
            setFile({ uri: asset.uri, name: asset.name, type: mimeOf(asset.name, asset.mimeType), size: asset.size ?? null });
            setDraft(null);
            setSkipped([]);
            read.reset();
            if (!name.trim()) setName(asset.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 80));
        } catch {
            setFailure("That file could not be opened.");
        }
    }

    function upload(picked: Picked): File {
        return new StoredFile(picked.uri) as unknown as File;
    }

    function readDetails() {
        if (!file) return;
        read.mutate(upload(file), {
            onSuccess: (found) => {
                setDraft(found);
                setName(found.name);
                setKind(found.kind);
            },
        });
    }

    function toggle(key: string) {
        setSkipped(skipped.includes(key) ? skipped.filter((entry) => entry !== key) : [...skipped, key]);
    }

    async function submit() {
        if (!file) return;
        setSaving(true);
        setFailure(null);
        try {
            const id = newId();
            await add.mutateAsync({ id, name: name.trim(), kind, sharedWith, file: upload(file) });
            keepCopy(trip.id, { id, mime: file.type }, file.uri);
            if (draft) {
                for (const [index, item] of draft.plan.entries()) {
                    if (skipped.includes(`plan-${index}`)) continue;
                    await addPlan.mutateAsync({ ...item, fixed: true, documentId: id });
                }
                if (draft.expense && owner && !skipped.includes("expense")) {
                    await addExpense.mutateAsync({
                        kind: "expense",
                        name: draft.expense.name,
                        amount: draft.expense.amount,
                        day: draft.expense.day,
                        paidBy: owner.id,
                        sharedBy: trip.members.map((member) => member.id),
                    });
                }
            }
            onDone();
        } catch (problem) {
            setFailure(problem instanceof Error ? (friendly(problem) ?? "") : "That could not be saved.");
            setSaving(false);
        }
    }

    return (
        <>
            <Pressable accessibilityRole="button" style={[ui.panel, styles.pick]} onPress={() => void choose()}>
                <FileUp size={20} strokeWidth={1.5} color={colors.accent} />
                <View style={ui.rowMain}>
                    <Text style={ui.rowTitle} numberOfLines={1}>
                        {file ? file.name : "Choose a file"}
                    </Text>
                    <Text style={ui.rowNote}>
                        {file ? (file.size === null ? "Ready to add" : fileSize(file.size)) : "PDF or image, up to 15 MB"}
                    </Text>
                </View>
            </Pressable>
            {tooBig && <Text style={ui.error}>Files can be up to 15 MB.</Text>}

            {file && !tooBig && !draft && (
                <Button
                    variant="secondary"
                    label={read.isPending ? "Reading…" : "Read the details for me"}
                    disabled={read.isPending}
                    onPress={readDetails}
                />
            )}

            {draft && (draft.plan.length > 0 || draft.expense) && (
                <View style={ui.fieldGroup}>
                    <Text style={ui.label}>Also add</Text>
                    <View style={ui.chipsWrap}>
                        {draft.plan.map((item, index) => (
                            <Choice
                                key={`plan-${index}`}
                                multi
                                label={`${item.name} · ${longDay(item.day)}${item.time ? ` · ${item.time}` : ""}`}
                                active={!skipped.includes(`plan-${index}`)}
                                onPress={() => toggle(`plan-${index}`)}
                            />
                        ))}
                        {draft.expense && (
                            <Choice
                                multi
                                label={`Expense of € ${money(draft.expense.amount)}${
                                    trip.members.length > 1 ? ", paid by you and split between everyone" : ""
                                }`}
                                active={!skipped.includes("expense")}
                                onPress={() => toggle("expense")}
                            />
                        )}
                    </View>
                </View>
            )}

            <Field label="Name" placeholder="Boarding pass to Lisbon" value={name} onChangeText={setName} maxLength={80} />

            <View style={ui.fieldGroup}>
                <Text style={ui.label}>Kind</Text>
                <View style={ui.chipsWrap} accessibilityRole="radiogroup">
                    {KINDS.map((option) => (
                        <Choice key={option.kind} label={option.label} active={kind === option.kind} onPress={() => setKind(option.kind)} />
                    ))}
                </View>
            </View>

            <AudiencePicker members={trip.members} groupLink={trip.link !== null} value={sharedWith} onChange={setSharedWith} />

            {error && <Text style={ui.error}>{error}</Text>}

            <Button label={busy ? "Saving…" : "Add document"} disabled={blocked} onPress={() => void submit()} />
        </>
    );
}

const styles = StyleSheet.create({
    pick: { flexDirection: "row", alignItems: "center", gap: 12 },
});
