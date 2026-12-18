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

function toggle(id: string) {
    folded = folded.includes(id) ? folded.filter((entry) => entry !== id) : [...folded, id];
    try {
        localStorage.setItem(KEY, JSON.stringify(folded));
    } catch (error) {
        console.warn("Could not remember folded sections", error);
    }
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function FoldKicker({ id, children }: { id: string; children: ReactNode }) {
    const isFolded = useSyncExternalStore(subscribe, () => folded.includes(id));
    const button = useRef<HTMLButtonElement>(null);

    useLayoutEffect(() => {
        button.current?.closest(".section")?.toggleAttribute("data-folded", isFolded);
    }, [isFolded]);

    return (
        <button ref={button} className="kicker kicker-accent fold-kicker" aria-expanded={!isFolded} onClick={() => toggle(id)}>
            {children}
            <ChevronDown className={`fold-chevron${isFolded ? " folded" : ""}`} size={14} strokeWidth={1.5} aria-hidden />
        </button>
    );
}
