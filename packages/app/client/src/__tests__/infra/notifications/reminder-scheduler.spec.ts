import { beforeEach, expect, it, vi } from 'vitest';

// The mock keeps the device's scheduled identifiers, so tests check the final schedule.
const device = vi.hoisted(() => ({ scheduled: [] as string[] }));
const notifications = vi.hoisted(() => ({
    getAllScheduledNotificationsAsync: vi.fn(async () => device.scheduled.map((identifier) => ({ identifier }))),
    cancelScheduledNotificationAsync: vi.fn(async (identifier: string) => {
        device.scheduled = device.scheduled.filter((item) => item !== identifier);
    }),
    scheduleNotificationAsync: vi.fn(async ({ identifier }: { identifier: string; trigger: unknown }) => {
        device.scheduled = [...device.scheduled.filter((item) => item !== identifier), identifier];
    }),
}));
vi.mock('expo-notifications', () => ({
    ...notifications,
    SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly' },
    IosAuthorizationStatus: { PROVISIONAL: 3 },
}));
vi.mock('react-native', () => ({ Linking: { openSettings: vi.fn() } }));

const water = { identifier: 'reminder-a-daily', counterId: 'a', title: 'Water', weekday: null, hour: 9, minute: 30 };
const steps = { identifier: 'reminder-b-2', counterId: 'b', title: 'Steps', weekday: 2, hour: 18, minute: 0 };

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
});

it('replaces stale reminders, keeps other notifications, and schedules each reminder trigger', async () => {
    const { ReminderScheduler } = await import('../../../infra/notifications/reminder-scheduler.ios');
    device.scheduled = ['reminder-a-daily', 'reminder-old-3', 'other'];
    await ReminderScheduler.apply([water, steps]);
    expect(device.scheduled.sort()).toEqual(['other', 'reminder-a-daily', 'reminder-b-2']);
    expect(notifications.scheduleNotificationAsync.mock.calls.map(([request]) => request.trigger)).toEqual([
        { type: 'daily', hour: 9, minute: 30 },
        { type: 'weekly', weekday: 2, hour: 18, minute: 0 },
    ]);
});

it('skips an unchanged set, and keeps the latest of two quick changes', async () => {
    const { ReminderScheduler } = await import('../../../infra/notifications/reminder-scheduler.ios');
    device.scheduled = [];
    await ReminderScheduler.apply([water]);
    await ReminderScheduler.apply([water]);
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    await Promise.all([ReminderScheduler.apply([steps]), ReminderScheduler.apply([])]);
    expect(device.scheduled).toEqual([]);
});
