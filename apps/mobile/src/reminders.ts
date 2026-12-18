import type { Trip } from "@lovia/domain";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { useEffect } from "react";

const CHANNEL = "todos";

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
    }),
});

const prefix = (tripId: string) => `todo-${tripId}-`;

function nineOn(day: string): Date {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1, 9, 0, 0, 0);
}

export async function allowReminders(): Promise<boolean> {
    try {
        const current = await Notifications.getPermissionsAsync();
        if (current.granted) return true;
        if (!current.canAskAgain) return false;
        return (await Notifications.requestPermissionsAsync()).granted;
    } catch {
        return false;
    }
}

export async function clearReminders(tripId: string): Promise<void> {
    try {
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();
        await Promise.all(
            scheduled
                .filter((request) => request.identifier.startsWith(prefix(tripId)))
                .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
        );
    } catch {
        return;
    }
}

type Due = { id: string; name: string; due: string };

async function schedule(tripId: string, tripName: string, list: Due[]): Promise<void> {
    await clearReminders(tripId);
    if (list.length === 0 || !(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: "To-do reminders",
        importance: AndroidImportance.DEFAULT,
    });
    const now = Date.now();
    for (const todo of list) {
        const date = nineOn(todo.due);
        if (date.getTime() <= now) continue;
        await Notifications.scheduleNotificationAsync({
            identifier: `${prefix(tripId)}${todo.id}`,
            content: { title: todo.name, body: `Due today for ${tripName}`, data: { tripId } },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
        });
    }
}

export function useReminders(trip: Trip | undefined): void {
    const tripId = trip?.id;
    const tripName = trip?.name ?? "";
    const off = trip?.archived ?? false;
    const signature = JSON.stringify(
        (trip?.todos ?? [])
            .filter((todo) => !todo.done && todo.due !== null)
            .map((todo): Due => ({ id: todo.id, name: todo.name, due: todo.due ?? "" })),
    );

    useEffect(() => {
        if (!tripId) return;
        void schedule(tripId, tripName, off ? [] : (JSON.parse(signature) as Due[])).catch(() => undefined);
    }, [tripId, tripName, off, signature]);
}
