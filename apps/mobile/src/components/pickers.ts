import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { clockTime, isoDay } from "@lovia/domain";
import { Platform } from "react-native";

function toDate(day: string): Date {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1);
}

export function pickDay(
    current: string | null,
    onPick: (day: string) => void,
    bounds: { min?: string | undefined; max?: string | undefined } = {},
): void {
    if (Platform.OS !== "android") return;
    DateTimePickerAndroid.open({
        value: current ? toDate(current) : new Date(),
        mode: "date",
        ...(bounds.min ? { minimumDate: toDate(bounds.min) } : {}),
        ...(bounds.max ? { maximumDate: toDate(bounds.max) } : {}),
        onValueChange: (_event, date) => onPick(isoDay(date)),
    });
}

export function pickTime(current: string | null, onPick: (time: string) => void): void {
    if (Platform.OS !== "android") return;
    const value = new Date();
    if (current) {
        const [hours, minutes] = current.split(":").map(Number);
        value.setHours(hours ?? 9, minutes ?? 0, 0, 0);
    }
    DateTimePickerAndroid.open({
        value,
        mode: "time",
        is24Hour: true,
        onValueChange: (_event, date) => onPick(clockTime(date)),
    });
}
