import { Pressable, Text } from "react-native";
import { useStyles } from "../theme";
import { makeUi } from "../ui";

type Props = { label: string; active: boolean; onPress: () => void; multi?: boolean };

export function Choice({ label, active, onPress, multi = false }: Props) {
    const ui = useStyles(makeUi);
    return (
        <Pressable
            accessibilityRole={multi ? "checkbox" : "radio"}
            accessibilityState={multi ? { checked: active } : { selected: active }}
            style={[ui.chip, active && ui.chipActive]}
            onPress={onPress}
        >
            <Text style={[ui.chipText, active && ui.chipTextActive]}>{label}</Text>
        </Pressable>
    );
}
