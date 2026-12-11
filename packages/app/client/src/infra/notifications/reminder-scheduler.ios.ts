import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';

import { REMINDER_PREFIX } from '../../utils/reminders';

import type { ReminderRequest } from '../../utils/reminders';

// The app sets no foreground handler, so iOS does not show a reminder while Tally is open.
let applied: string | null = null;
let latest: ReminderRequest[] = [];
let queue = Promise.resolve();

const isAllowed = (settings: Notifications.NotificationPermissionsStatus) =>
    settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

export const ReminderScheduler = {
    supported: true,

    // Reads the setting only. It does not ask for permission.
    async enabled() {
        return isAllowed(await Notifications.getPermissionsAsync());
    },

    async allowed() {
        const settings = await Notifications.getPermissionsAsync();
        if (isAllowed(settings)) return true;
        return settings.canAskAgain && isAllowed(await Notifications.requestPermissionsAsync());
    },

    openSettings: () => Linking.openSettings(),

    // Runs one at a time. Each run applies the latest requests, so a quick series of changes schedules once.
    apply(requests: ReminderRequest[]) {
        latest = requests;
        const run = queue.then(() => applyNow(latest));
        queue = run.catch(() => undefined);
        return run;
    },
};

// Make the scheduled reminders match the requests. Other scheduled notifications stay.
async function applyNow(requests: ReminderRequest[]) {
    const signature = JSON.stringify(requests);
    if (signature === applied) return;
    // The schedule changes from here. It matches a set again only after each request of the set is scheduled.
    applied = null;
    const keep = new Set(requests.map((request) => request.identifier));
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
        scheduled
            .filter(({ identifier }) => identifier.startsWith(REMINDER_PREFIX) && !keep.has(identifier))
            .map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)),
    );
    // A delivered reminder that the set does not keep goes away too, for example after a sign-out.
    const presented = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(
        presented
            .map(({ request }) => request.identifier)
            .filter((identifier) => identifier.startsWith(REMINDER_PREFIX) && !keep.has(identifier))
            .map((identifier) => Notifications.dismissNotificationAsync(identifier)),
    );
    // iOS refuses each request while notifications are off. A later apply schedules them.
    if (!(await ReminderScheduler.enabled())) return;
    // A request with an existing identifier replaces it, with the current title and time.
    for (const { identifier, counterId, title, weekday, hour, minute } of requests) {
        await Notifications.scheduleNotificationAsync({
            identifier,
            content: { title, body: 'Time to update your count.', data: { counterId } },
            trigger:
                weekday === null
                    ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute }
                    : { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour, minute },
        });
    }
    applied = signature;
}
