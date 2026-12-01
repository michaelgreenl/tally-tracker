import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Reminder } from '../../utils/reminders';

const REMINDERS_KEY = 'app_reminders';

// Reminders stay on this device. The keys are counter IDs.
export const ReminderStorage = {
    async getAll(): Promise<Record<string, Reminder>> {
        const value = await AsyncStorage.getItem(REMINDERS_KEY);
        const reminders: unknown = value ? JSON.parse(value) : {};
        if (!reminders || typeof reminders !== 'object') return {};
        // A reminder from before a reminder could have several times has one `hour` and `minute`.
        type Saved = Reminder & { hour?: number; minute?: number };
        return Object.fromEntries(
            Object.entries(reminders as Record<string, Saved>).map(([counterId, { weekdays, times, hour, minute }]) => [
                counterId,
                { weekdays, times: times ?? [(hour ?? 9) * 60 + (minute ?? 0)] },
            ]),
        );
    },

    async set(counterId: string, reminder: Reminder | null) {
        const { [counterId]: _old, ...reminders } = await this.getAll();
        await AsyncStorage.setItem(
            REMINDERS_KEY,
            JSON.stringify(reminder ? { ...reminders, [counterId]: reminder } : reminders),
        );
    },
};
