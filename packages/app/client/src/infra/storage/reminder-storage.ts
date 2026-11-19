import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Reminder } from '../../utils/reminders';

const REMINDERS_KEY = 'app_reminders';

// Reminders stay on this device. The keys are counter IDs.
export const ReminderStorage = {
    async getAll(): Promise<Record<string, Reminder>> {
        const value = await AsyncStorage.getItem(REMINDERS_KEY);
        const reminders: unknown = value ? JSON.parse(value) : {};
        return reminders && typeof reminders === 'object' ? (reminders as Record<string, Reminder>) : {};
    },

    async set(counterId: string, reminder: Reminder | null) {
        const { [counterId]: _old, ...reminders } = await this.getAll();
        await AsyncStorage.setItem(
            REMINDERS_KEY,
            JSON.stringify(reminder ? { ...reminders, [counterId]: reminder } : reminders),
        );
    },
};
