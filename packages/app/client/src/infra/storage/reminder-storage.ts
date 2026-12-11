import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Reminder } from '../../utils/reminders';

const REMINDERS_KEY = 'app_reminders';
const ownerKey = (owner: string) => `${REMINDERS_KEY}_${owner}`;

// Reminders stay on this device. Each owner, an account or the guest, has a map. Its keys are counter IDs.
export const ReminderStorage = {
    async getAll(owner: string): Promise<Record<string, Reminder>> {
        let value = await AsyncStorage.getItem(ownerKey(owner));
        // Earlier 1.2.0 builds kept one map for all owners. The first owner that loads after the update gets it.
        const old = value === null && (await AsyncStorage.getItem(REMINDERS_KEY));
        if (old) {
            await AsyncStorage.setItem(ownerKey(owner), old);
            await AsyncStorage.removeItem(REMINDERS_KEY);
            value = old;
        }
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

    async set(owner: string, counterId: string, reminder: Reminder | null) {
        const { [counterId]: _old, ...reminders } = await this.getAll(owner);
        await AsyncStorage.setItem(
            ownerKey(owner),
            JSON.stringify(reminder ? { ...reminders, [counterId]: reminder } : reminders),
        );
    },

    // A sign-in moves the guest counters to the account. Their reminders go with them.
    async moveGuestTo(userId: string) {
        const reminders = { ...(await this.getAll('guest')), ...(await this.getAll(userId)) };
        await AsyncStorage.setItem(ownerKey(userId), JSON.stringify(reminders));
        await this.remove('guest');
        return reminders;
    },

    remove(owner: string) {
        return AsyncStorage.removeItem(ownerKey(owner));
    },
};
