import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../../theme/colors';
import { hapticFeedback } from '../../infra/feedback/haptics';
import { ReminderScheduler } from '../../infra/notifications/reminder-scheduler';
import { useCounters } from '../../contexts/counter-context';
import { REMINDER_PERMISSION_MESSAGE } from '../../utils/reminders';
import { Dialog } from '../shared/dialog';
import { ToolbarButton } from '../shared/toolbar-button';
import { ReminderTimePicker } from './reminder-time-picker';

import type { ClientCounter } from '@tally/core/client';

// A week starts on Monday, as with the weekly reset. The numbers are notification weekdays.
const DAYS = [
    { weekday: 2, label: 'Mon', name: 'Monday' },
    { weekday: 3, label: 'Tue', name: 'Tuesday' },
    { weekday: 4, label: 'Wed', name: 'Wednesday' },
    { weekday: 5, label: 'Thu', name: 'Thursday' },
    { weekday: 6, label: 'Fri', name: 'Friday' },
    { weekday: 7, label: 'Sat', name: 'Saturday' },
    { weekday: 1, label: 'Sun', name: 'Sunday' },
];

export function CounterReminderDialog({ counter, onClose }: { counter: ClientCounter; onClose: () => void }) {
    const { reminders, setReminder } = useCounters();
    const saved = reminders[counter.id];
    const [weekdays, setWeekdays] = useState(saved?.weekdays ?? DAYS.map((day) => day.weekday));
    const [time, setTime] = useState(() => {
        const date = new Date();
        date.setHours(saved?.hour ?? 9, saved?.minute ?? 0, 0, 0);
        return date;
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    async function save(turnOff = false) {
        if (saving) return;
        if (!turnOff && !weekdays.length) {
            setError('Choose at least one day.');
            return;
        }
        setSaving(true);
        const result = await setReminder(
            counter.id,
            turnOff ? null : { hour: time.getHours(), minute: time.getMinutes(), weekdays },
        );
        setSaving(false);
        if (result.success) onClose();
        else setError(result.message);
    }

    return (
        <Dialog
            visible
            dismissOnBackdropPress
            onRequestClose={() => {
                if (!saving) onClose();
            }}
            title='Reminder'
            description={`Get a reminder for ${counter.title} on this device.`}
            testID='counter-reminder-dialog'
            leadingAction={
                <ToolbarButton
                    label='Cancel reminder changes'
                    icon='close'
                    disabled={saving}
                    onPress={onClose}
                    testID='counter-reminder-cancel'
                />
            }
            trailingAction={
                <ToolbarButton
                    label={saving ? 'Saving reminder' : 'Save reminder'}
                    icon='check'
                    disabled={saving}
                    onPress={() => void save()}
                    testID='counter-reminder-save'
                />
            }
        >
            <ReminderTimePicker
                value={time}
                onChange={(next) => {
                    setTime(next);
                    setError('');
                }}
            />
            <View style={styles.days}>
                {DAYS.map((day) => {
                    const checked = weekdays.includes(day.weekday);
                    return (
                        <Pressable
                            key={day.weekday}
                            accessibilityRole='checkbox'
                            accessibilityLabel={day.name}
                            accessibilityState={{ checked, disabled: saving }}
                            disabled={saving}
                            onPress={() => {
                                hapticFeedback();
                                setError('');
                                setWeekdays((current) =>
                                    checked
                                        ? current.filter((item) => item !== day.weekday)
                                        : [...current, day.weekday],
                                );
                            }}
                            style={({ pressed }) => [
                                styles.day,
                                checked && styles.dayChecked,
                                pressed && !checked && styles.dayPressed,
                            ]}
                            testID={`counter-reminder-day-${day.weekday}`}
                        >
                            <Text
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.75}
                                style={[styles.dayText, checked && styles.dayTextChecked]}
                            >
                                {day.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
            {Boolean(error) && (
                <View style={styles.errorRow}>
                    <Text
                        accessibilityLiveRegion='polite'
                        accessibilityRole='alert'
                        style={styles.error}
                        testID='counter-reminder-error'
                    >
                        {error}
                    </Text>
                    {error === REMINDER_PERMISSION_MESSAGE && (
                        <Pressable
                            accessibilityRole='button'
                            onPress={() => void ReminderScheduler.openSettings()}
                            style={({ pressed }) => [styles.textButton, pressed && styles.dayPressed]}
                            testID='counter-reminder-settings'
                        >
                            <Text style={styles.link}>Open Settings</Text>
                        </Pressable>
                    )}
                </View>
            )}
            {saved && (
                <Pressable
                    accessibilityRole='button'
                    disabled={saving}
                    onPress={() => void save(true)}
                    style={({ pressed }) => [styles.textButton, pressed && styles.dayPressed]}
                    testID='counter-reminder-off'
                >
                    <Text style={styles.turnOff}>Turn off reminder</Text>
                </Pressable>
            )}
        </Dialog>
    );
}

const styles = StyleSheet.create({
    days: { flexDirection: 'row', gap: 6 },
    day: {
        flex: 1,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 2,
        backgroundColor: colors.input,
        borderWidth: 2,
        borderColor: colors.border,
        borderRadius: 10,
    },
    dayChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
    dayPressed: { backgroundColor: colors.input },
    dayText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
    dayTextChecked: { color: colors.onPrimary },
    errorRow: { alignItems: 'center', gap: 4 },
    error: { color: colors.danger, fontSize: 14, textAlign: 'center' },
    textButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
    link: { color: colors.link, fontSize: 16, fontWeight: '600' },
    turnOff: { color: colors.danger, fontSize: 16, fontWeight: '600' },
});
