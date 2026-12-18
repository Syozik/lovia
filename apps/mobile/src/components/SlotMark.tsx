import { Ticket } from "lucide-react-native";
import { View } from "react-native";
import { useStyles, useTheme } from "../theme";
import { makeUi } from "../ui";

export function SlotMark({ fixed }: { fixed: boolean }) {
    const ui = useStyles(makeUi);
    const { colors } = useTheme();

    return (
        <View accessibilityRole="image" accessibilityLabel={fixed ? "Booked" : "Flexible"} style={[ui.slotMark, { marginTop: fixed ? 3 : 6 }]}>
            {fixed ? <Ticket size={14} strokeWidth={1.75} color={colors.accent} /> : <View style={ui.dot} />}
        </View>
    );
}
