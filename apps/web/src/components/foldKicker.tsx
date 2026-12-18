import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { useLayoutEffect, useRef, useSyncExternalStore } from "react";

const KEY = "lovia-folded";
const listeners = new Set<() => void>();

function read(): string[] {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
        return Array.isArray(stored) ? stored.filter((entry) => typeof entry === "string") : [];
    } catch {
        return [];
    }
}

let folded = read();
const thisVisit = new Map<string, boolean>();

function isFolded(id: string, empty: boolean): boolean {
    return thisVisit.get(id) ?? (empty || folded.includes(id));
}

function toggle(id: string, empty: boolean) {
    const next = !isFolded(id, empty);
    thisVisit.set(id, next);
    if (!empty) {
        folded = next ? [...folded.filter((entry) => entry !== id), id] : folded.filter((entry) => entry !== id);
        try {
            localStorage.setItem(KEY, JSON.stringify(folded));
        } catch (error) {
            console.warn("Could not remember folded sections", error);
        }
    }
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

type Props = { id: string; empty?: boolean; collapsed?: boolean; children: ReactNode };

export function FoldKicker({ id, empty: isEmpty = false, collapsed = false, children }: Props) {
    const empty = isEmpty || collapsed;
    const wasEmpty = useRef(empty);
    const closed = useSyncExternalStore(subscribe, () => isFolded(id, empty));
    const button = useRef<HTMLButtonElement>(null);

    useLayoutEffect(() => {
        if (wasEmpty.current && !empty) thisVisit.delete(id);
        wasEmpty.current = empty;
    }, [empty, id]);

    useLayoutEffect(() => {
        button.current?.closest(".section")?.toggleAttribute("data-folded", closed);
    }, [closed]);

    return (
        <button ref={button} className="kicker kicker-accent fold-kicker" aria-expanded={!closed} onClick={() => toggle(id, empty)}>
            {children}
            <ChevronDown className={`fold-chevron${closed ? " folded" : ""}`} size={14} strokeWidth={1.5} aria-hidden />
        </button>
    );
}
