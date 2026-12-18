import type { Audience, Member } from "@lovia/domain";
import { list } from "@lovia/view";
import { useState } from "react";
import { Text, View } from "react-native";
import { useStyles } from "../theme";
import { makeUi } from "../ui";
import { Choice } from "./Choice";

type Mode = "none" | "all" | "some";

const MODES: { mode: Mode; label: string }[] = [
    { mode: "none", label: "Only me" },
    { mode: "all", label: "Everyone" },
    { mode: "some", label: "Some people" },
];

type Props = {
    members: readonly Member[];
    groupLink: boolean;
    value: Audience;
    onChange: (value: Audience) => void;
};

export function AudiencePicker({ members, groupLink, value, onChange }: Props) {
    const ui = useStyles(makeUi);
    const friends = members.filter((member) => !member.isOwner);
    const [mode, setMode] = useState<Mode>(value === "all" ? "all" : value.length > 0 ? "some" : "none");
    const picked = value === "all" ? [] : value;
    const linkless = friends.filter((friend) => picked.includes(friend.id) && friend.link === null).map((friend) => friend.name);
    const unreachable = value === "all" && !groupLink && friends.some((friend) => friend.link === null);

    function choose(next: Mode) {
        setMode(next);
        onChange(next === "all" ? "all" : []);
    }

    function toggle(id: string) {
        onChange(picked.includes(id) ? picked.filter((entry) => entry !== id) : [...picked, id]);
    }

    if (friends.length === 0) return null;

    return (
        <View style={ui.fieldGroup}>
            <Text style={ui.label}>Who can see it</Text>
            <View style={ui.chipsWrap} accessibilityRole="radiogroup">
                {MODES.map((option) => (
                    <Choice key={option.mode} label={option.label} active={mode === option.mode} onPress={() => choose(option.mode)} />
                ))}
            </View>
            {mode === "some" && (
                <View style={ui.chipsWrap}>
                    {friends.map((friend) => (
                        <Choice
                            key={friend.id}
                            multi
                            label={friend.name}
                            active={picked.includes(friend.id)}
                            onPress={() => toggle(friend.id)}
                        />
                    ))}
                </View>
            )}
            {unreachable && <Text style={ui.rowNote}>There is no group link yet. Get one under People on the Trip tab.</Text>}
            {linkless.length > 0 && (
                <Text style={ui.rowNote}>
                    {list(linkless)} {linkless.length === 1 ? "needs" : "need"} a personal link to see this. Create it under
                    People on the Trip tab.
                </Text>
            )}
        </View>
    );
}
