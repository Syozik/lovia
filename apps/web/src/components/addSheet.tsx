import {
    newId,
    useAddDocument,
    useAddExpense,
    useAddPlanItem,
    useAddTodo,
    useDeleteExpense,
    useDeletePlanItem,
    useDeleteTodo,
    useReadBooking,
    useUpdateExpense,
    useUpdatePlanItem,
    useUpdateTodo,
} from "@lovia/api";
import { eachDay, isoDay } from "@lovia/domain";
import type { Audience, BookingDraft, DocKind, Expense, PlanItem, Todo, Trip } from "@lovia/domain";
import { fileSize, longDay, money } from "@lovia/view";
import { Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { DOC_GROUPS } from "../docGroups";
import type { AddTarget } from "../navigation";
import { friendly, parseAmount } from "../navigation";
import { AudiencePicker } from "./audiencePicker";
import { Sheet } from "./sheet";

type Kind = AddTarget["kind"];

const KINDS: { kind: Kind; label: string }[] = [
    { kind: "plan", label: "Plan" },
    { kind: "todo", label: "To do" },
    { kind: "doc", label: "Document" },
    { kind: "expense", label: "Expense" },
];

type FormProps = { trip: Trip; onClose: () => void };

function Submit({ busy, blocked, label, onDelete }: { busy: boolean; blocked: boolean; label: string; onDelete?: (() => void) | undefined }) {
    return (
        <div className="actions">
            {onDelete && (
                <button className="btn btn-secondary btn-icon" type="button" aria-label="Delete" disabled={busy} onClick={onDelete}>
                    <Trash2 size={16} strokeWidth={1.5} aria-hidden />
                </button>
            )}
            <button className="btn btn-primary" type="submit" disabled={blocked}>
                {busy ? "One moment…" : label}
            </button>
        </div>
    );
}

function PlanForm({ trip, day: preset, existing, onClose }: FormProps & { day: string | undefined; existing: PlanItem | undefined }) {
    const create = useAddPlanItem(trip.id);
    const update = useUpdatePlanItem(trip.id);
    const remove = useDeletePlanItem(trip.id);
    const add = existing ? update : create;
    const days = eachDay(trip.startsOn, trip.endsOn);
    const today = isoDay(new Date());
    const [name, setName] = useState(existing?.name ?? "");
    const [day, setDay] = useState(existing?.day ?? preset ?? (days.includes(today) ? today : trip.startsOn));
    const [time, setTime] = useState(existing?.time ?? "");
    const [note, setNote] = useState(existing?.note ?? "");
    const [fixed, setFixed] = useState(existing?.fixed ?? false);
    const [documentId, setDocumentId] = useState(existing?.documentId ?? "");
    const busy = add.isPending || remove.isPending;
    const blocked = busy || !name.trim();

    return (
        <form
            className="form"
            onSubmit={(event) => {
                event.preventDefault();
                if (blocked) return;
                const item = { name: name.trim(), day, time: time || null, note: note.trim(), fixed, documentId: documentId || null };
                if (existing) update.mutate({ id: existing.id, ...item }, { onSuccess: onClose });
                else create.mutate(item, { onSuccess: onClose });
            }}
        >
            <label className="field">
                <span>What</span>
                <input
                    className="input"
                    placeholder="Dinner at Taberna da Rua"
                    autoFocus={!existing}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                />
            </label>

            <div className="field-row">
                <label className="field">
                    <span>Day</span>
                    <select className="input" value={day} onChange={(event) => setDay(event.target.value)}>
                        {days.map((option) => (
                            <option key={option} value={option}>
                                {longDay(option)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="field">
                    <span>Time (optional)</span>
                    <input className="input" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
                </label>
            </div>

            <label className="field">
                <span>Note (optional)</span>
                <input
                    className="input"
                    placeholder="Address, booking reference"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                />
            </label>

            {trip.documents.length > 0 && (
                <label className="field">
                    <span>Document (optional)</span>
                    <select className="input" value={documentId} onChange={(event) => setDocumentId(event.target.value)}>
                        <option value="">None</option>
                        {trip.documents.map((document) => (
                            <option key={document.id} value={document.id}>
                                {document.name}
                            </option>
                        ))}
                    </select>
                </label>
            )}

            <label className="check-line">
                <input type="checkbox" checked={fixed} onChange={(event) => setFixed(event.target.checked)} />
                Booked, so it can't move
            </label>

            {(add.error ?? remove.error) && <span className="form-error">{friendly(add.error ?? remove.error)}</span>}

            <Submit
                busy={busy}
                blocked={blocked}
                label={existing ? "Save" : "Add to the plan"}
                onDelete={existing ? () => remove.mutate(existing.id, { onSuccess: onClose }) : undefined}
            />
        </form>
    );
}

function TodoForm({ trip, existing, onClose }: FormProps & { existing: Todo | undefined }) {
    const create = useAddTodo(trip.id);
    const update = useUpdateTodo(trip.id);
    const remove = useDeleteTodo(trip.id);
    const add = existing ? update : create;
    const [name, setName] = useState(existing?.name ?? "");
    const [due, setDue] = useState(existing?.due ?? "");
    const [ownerId, setOwnerId] = useState(existing?.ownerId ?? "");
    const busy = add.isPending || remove.isPending;
    const blocked = busy || !name.trim();

    return (
        <form
            className="form"
            onSubmit={(event) => {
                event.preventDefault();
                if (blocked) return;
                const todo = { name: name.trim(), due: due || null, ownerId: ownerId || null };
                if (existing) update.mutate({ id: existing.id, ...todo }, { onSuccess: onClose });
                else create.mutate({ ...todo, shared: true }, { onSuccess: onClose });
            }}
        >
            <label className="field">
                <span>What needs doing</span>
                <input
                    className="input"
                    placeholder="Buy Pena Palace tickets"
                    autoFocus={!existing}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                />
            </label>

            <div className="field-row">
                <label className="field">
                    <span>Who</span>
                    <select className="input" value={ownerId} onChange={(event) => setOwnerId(event.target.value)}>
                        <option value="">Anyone</option>
                        {trip.members.map((member) => (
                            <option key={member.id} value={member.id}>
                                {member.isOwner ? "You" : member.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="field">
                    <span>Due (optional)</span>
                    <input
                        className="input"
                        type="date"
                        max={trip.endsOn}
                        value={due}
                        onChange={(event) => setDue(event.target.value)}
                    />
                </label>
            </div>

            {(add.error ?? remove.error) && <span className="form-error">{friendly(add.error ?? remove.error)}</span>}

            <Submit
                busy={busy}
                blocked={blocked}
                label={existing ? "Save" : "Add to-do"}
                onDelete={existing ? () => remove.mutate(existing.id, { onSuccess: onClose }) : undefined}
            />
        </form>
    );
}

const MAX_BYTES = 15 * 1024 * 1024;

function DocForm({ trip, onClose }: FormProps) {
    const add = useAddDocument(trip.id);
    const addPlan = useAddPlanItem(trip.id);
    const addExpense = useAddExpense(trip.id);
    const read = useReadBooking(trip.id);
    const [file, setFile] = useState<File | null>(null);
    const [name, setName] = useState("");
    const [kind, setKind] = useState<DocKind>("travel");
    const [sharedWith, setSharedWith] = useState<Audience>([]);
    const [found, setFound] = useState<BookingDraft | null>(null);
    const [skipped, setSkipped] = useState<string[]>([]);
    const [failed, setFailed] = useState<string | null>(null);
    const tooBig = file !== null && file.size > MAX_BYTES;
    const busy = add.isPending || addPlan.isPending || addExpense.isPending;
    const blocked = busy || !file || tooBig || !name.trim();
    const kept = (key: string) => !skipped.includes(key);
    const tick = (key: string) =>
        setSkipped((current) => (current.includes(key) ? current.filter((entry) => entry !== key) : [...current, key]));

    async function save(picked: File) {
        const id = newId();
        setFailed(null);
        try {
            await add.mutateAsync({ id, name: name.trim(), kind, file: picked, sharedWith });
            for (const [index, item] of (found?.plan ?? []).entries()) {
                if (kept(`plan-${index}`)) await addPlan.mutateAsync({ ...item, fixed: true, documentId: id });
            }
            const owner = trip.members.find((member) => member.isOwner);
            if (found?.expense && owner && kept("expense")) {
                await addExpense.mutateAsync({
                    ...found.expense,
                    paidBy: owner.id,
                    sharedBy: trip.members.map((member) => member.id),
                });
            }
            onClose();
        } catch (error) {
            setFailed(friendly(error instanceof Error ? error : new Error("Something went wrong")));
        }
    }

    return (
        <form
            className="form"
            onSubmit={(event) => {
                event.preventDefault();
                if (blocked || !file) return;
                void save(file);
            }}
        >
            <label className="file-pick">
                <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                        const picked = event.target.files?.[0] ?? null;
                        setFile(picked);
                        setFound(null);
                        setSkipped([]);
                        read.reset();
                        if (picked && !name.trim()) setName(picked.name.replace(/\.[^.]+$/, "").slice(0, 80));
                    }}
                />
                <span className="file-pick-title">{file ? file.name : "Choose a file"}</span>
                <span className="row-note">{file ? fileSize(file.size) : "PDF or image, up to 15 MB"}</span>
            </label>
            {tooBig && <span className="form-error">That file is over 15 MB.</span>}

            {file && !tooBig && !found && (
                <button
                    className="btn btn-secondary btn-block"
                    type="button"
                    disabled={read.isPending}
                    onClick={() =>
                        read.mutate(file, {
                            onSuccess: (draft) => {
                                setFound(draft);
                                setName(draft.name);
                                setKind(draft.kind);
                            },
                        })
                    }
                >
                    <Sparkles size={16} strokeWidth={1.5} aria-hidden />
                    {read.isPending ? "Reading…" : "Read the details for me"}
                </button>
            )}
            {read.error && <span className="form-error">{friendly(read.error)}</span>}

            {found && (found.plan.length > 0 || found.expense) && (
                <div className="field">
                    <span>Also add</span>
                    {found.plan.map((item, index) => (
                        <label className="check-line" key={`${item.day}-${item.name}`}>
                            <input type="checkbox" checked={kept(`plan-${index}`)} onChange={() => tick(`plan-${index}`)} />
                            <span>
                                To the plan: {item.name} · {longDay(item.day)}
                                {item.time ? ` · ${item.time}` : ""}
                            </span>
                        </label>
                    ))}
                    {found.expense && (
                        <label className="check-line">
                            <input type="checkbox" checked={kept("expense")} onChange={() => tick("expense")} />
                            <span>
                                An expense of € {money(found.expense.amount)}
                                {trip.members.length > 1 ? ", paid by you and split between everyone" : ""}
                            </span>
                        </label>
                    )}
                </div>
            )}
            {found && found.plan.length === 0 && !found.expense && (
                <span className="row-note">Nothing to add to the plan was found in this file.</span>
            )}

            <label className="field">
                <span>Name</span>
                <input
                    className="input"
                    placeholder="Boarding pass to Lisbon"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                />
            </label>

            <label className="field">
                <span>Kind</span>
                <select className="input" value={kind} onChange={(event) => setKind(event.target.value as DocKind)}>
                    {DOC_GROUPS.map((group) => (
                        <option key={group.kind} value={group.kind}>
                            {group.label} · {group.hint}
                        </option>
                    ))}
                </select>
            </label>

            {trip.members.length > 1 && (
                <AudiencePicker
                    name="new-doc-audience"
                    members={trip.members}
                    groupLink={trip.link !== null}
                    value={sharedWith}
                    onChange={setSharedWith}
                />
            )}

            {failed && <span className="form-error">{failed}</span>}

            <button className="btn btn-primary btn-block" type="submit" disabled={blocked}>
                {busy ? "Saving…" : "Add document"}
            </button>
        </form>
    );
}

function ExpenseForm({ trip, existing, onClose }: FormProps & { existing: Expense | undefined }) {
    const create = useAddExpense(trip.id);
    const update = useUpdateExpense(trip.id);
    const remove = useDeleteExpense(trip.id);
    const add = existing ? update : create;
    const owner = trip.members.find((member) => member.isOwner) ?? trip.members[0];
    const [name, setName] = useState(existing?.name ?? "");
    const [amount, setAmount] = useState(existing ? (existing.amount / 100).toFixed(2) : "");
    const [day, setDay] = useState(existing?.day ?? isoDay(new Date()));
    const [paidBy, setPaidBy] = useState(existing?.paidBy ?? owner?.id ?? "");
    const [sharedBy, setSharedBy] = useState(() => existing?.sharedBy ?? trip.members.map((member) => member.id));
    const cents = parseAmount(amount);
    const group = trip.members.length > 1;
    const busy = add.isPending || remove.isPending;
    const blocked = busy || !name.trim() || cents === null || !day || !paidBy || sharedBy.length === 0;

    function toggle(id: string) {
        setSharedBy((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));
    }

    return (
        <form
            className="form"
            onSubmit={(event) => {
                event.preventDefault();
                if (blocked || cents === null) return;
                const expense = { name: name.trim(), amount: cents, day, paidBy, sharedBy };
                if (existing) update.mutate({ id: existing.id, ...expense }, { onSuccess: onClose });
                else create.mutate(expense, { onSuccess: onClose });
            }}
        >
            <label className="field">
                <span>What for</span>
                <input
                    className="input"
                    placeholder="Groceries for the flat"
                    autoFocus={!existing}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                />
            </label>

            <div className="field-row">
                <label className="field">
                    <span>Amount, €</span>
                    <input
                        className="input"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={amount}
                        onChange={(event) => setAmount(event.target.value)}
                    />
                </label>
                <label className="field">
                    <span>Day</span>
                    <input className="input" type="date" value={day} onChange={(event) => setDay(event.target.value)} />
                </label>
            </div>
            {amount.trim() !== "" && cents === null && <span className="form-error">Enter the amount as a number above zero.</span>}

            {group && (
                <>
                    <label className="field">
                        <span>Paid by</span>
                        <select className="input" value={paidBy} onChange={(event) => setPaidBy(event.target.value)}>
                            {trip.members.map((member) => (
                                <option key={member.id} value={member.id}>
                                    {member.isOwner ? "You" : member.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    <div className="field">
                        <span>Split evenly between</span>
                        <div className="chips-wrap">
                            {trip.members.map((member) => (
                                <button
                                    type="button"
                                    key={member.id}
                                    aria-pressed={sharedBy.includes(member.id)}
                                    className={`chip${sharedBy.includes(member.id) ? " active" : ""}`}
                                    onClick={() => toggle(member.id)}
                                >
                                    {member.isOwner ? "You" : member.name}
                                </button>
                            ))}
                        </div>
                    </div>
                    {sharedBy.length === 0 && <span className="form-error">Pick at least one person.</span>}
                </>
            )}

            {(add.error ?? remove.error) && <span className="form-error">{friendly(add.error ?? remove.error)}</span>}

            <Submit
                busy={busy}
                blocked={blocked}
                label={existing ? "Save" : "Add expense"}
                onDelete={existing ? () => remove.mutate(existing.id, { onSuccess: onClose }) : undefined}
            />
        </form>
    );
}

type Props = { trip: Trip; target: AddTarget; onClose: () => void };

export function AddSheet({ trip, target, onClose }: Props) {
    const [kind, setKind] = useState<Kind>(target.kind);
    const editing = Boolean(target.plan ?? target.todo ?? target.expense);

    return (
        <Sheet label={editing ? "Edit" : "Add to the trip"} onClose={onClose}>
            <h4 className="sheet-title">
                {editing ? (target.plan ?? target.todo ?? target.expense)?.name : `Add to ${trip.name}`}
            </h4>
            {!editing && (
                <div className="seg" role="radiogroup" aria-label="What to add">
                    {KINDS.map((option) => (
                        <label className="seg-opt" key={option.kind}>
                            <input
                                type="radio"
                                name="add-kind"
                                checked={kind === option.kind}
                                onChange={() => setKind(option.kind)}
                            />
                            {option.label}
                        </label>
                    ))}
                </div>
            )}
            {kind === "plan" && <PlanForm trip={trip} day={target.day} existing={target.plan} onClose={onClose} />}
            {kind === "todo" && <TodoForm trip={trip} existing={target.todo} onClose={onClose} />}
            {kind === "doc" && <DocForm trip={trip} onClose={onClose} />}
            {kind === "expense" && <ExpenseForm trip={trip} existing={target.expense} onClose={onClose} />}
        </Sheet>
    );
}
