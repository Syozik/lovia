import { useSession } from "@lovia/api";
import { LogOut } from "lucide-react";
import type { ThemePreference } from "../theme";
import { setThemePreference, useThemePreference } from "../theme";
import { Sheet } from "./sheet";

const THEMES: { value: ThemePreference; label: string }[] = [
    { value: "system", label: "System" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
];

export function SettingsSheet({ onClose, onSignOut }: { onClose: () => void; onSignOut: () => void }) {
    const { data: session } = useSession();
    const theme = useThemePreference();
    const user = session?.user;

    return (
        <Sheet label="Settings" onClose={onClose}>
            <h4 className="sheet-title">Settings</h4>

            <div className="field">
                <span>Theme</span>
                <div className="seg" role="radiogroup" aria-label="Theme">
                    {THEMES.map((option) => (
                        <label className="seg-opt" key={option.value}>
                            <input
                                type="radio"
                                name="theme"
                                checked={theme === option.value}
                                onChange={() => setThemePreference(option.value)}
                            />
                            {option.label}
                        </label>
                    ))}
                </div>
            </div>

            <div className="field">
                <span>Account</span>
                <div className="panel row row-tight settings-account">
                    <div className="row-main">
                        <div className="row-title">{user?.name ?? "Signed in"}</div>
                        {user?.email && <div className="row-note">{user.email}</div>}
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={onSignOut}>
                        <LogOut size={14} strokeWidth={1.5} aria-hidden />
                        Sign out
                    </button>
                </div>
            </div>
        </Sheet>
    );
}
