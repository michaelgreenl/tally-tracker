import { useEffect, useRef, useState } from 'react';
import { COUNTER_TITLE_MAX_LENGTH, counterGoalSchema, MONDAY } from '@tally/core/client';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme/colors';
import { fonts, MAX_FONT_SCALE } from '../../theme/fonts';
import { hapticFeedback } from '../../infra/feedback/haptics';
import { ReminderScheduler } from '../../infra/notifications/reminder-scheduler';
import { useCounters } from '../../contexts/counter-context';
import { REMINDER_PERMISSION_MESSAGE } from '../../utils/reminders';
import { FormField } from '../shared/auth-form';
import { CounterSheet } from './counter-sheet';
import { InfoTip } from '../shared/info-tip';
import { MessageText } from '../shared/message-text';
import { ReminderTimePicker } from './reminder-time-picker';
import { SegmentedControl } from '../shared/segmented-control';

import type { ClientCounter, HexColor, ResetIntervalType, UpdateCounterRequest } from '@tally/core/client';
import type { Reminder } from '../../utils/reminders';

type ResetChoice = ResetIntervalType | 'NEVER';
const RESET_OPTIONS = [
    { value: 'NEVER', label: 'Never' },
    { value: 'DAILY', label: 'Daily' },
    { value: 'WEEKLY', label: 'Weekly' },
    { value: 'MONTHLY', label: 'Monthly' },
] as const satisfies readonly { value: ResetChoice; label: string }[];
type ReminderChoice = 'NEVER' | 'DAILY' | 'WEEKLY';
const REMINDER_OPTIONS = [
    { value: 'NEVER', label: 'Never' },
    { value: 'DAILY', label: 'Daily' },
    { value: 'WEEKLY', label: 'Weekly' },
] as const satisfies readonly { value: ReminderChoice; label: string }[];
// The values are weekday numbers: 1 is Sunday and 7 is Saturday. The row starts with Monday.
const DAY_OPTIONS = [
    { value: 2, label: 'M', name: 'Monday' },
    { value: 3, label: 'T', name: 'Tuesday' },
    { value: 4, label: 'W', name: 'Wednesday' },
    { value: 5, label: 'T', name: 'Thursday' },
    { value: 6, label: 'F', name: 'Friday' },
    { value: 7, label: 'S', name: 'Saturday' },
    { value: 1, label: 'S', name: 'Sunday' },
];
const RESET_INFO =
    'The count returns to 0 at midnight: each day, on the chosen day each week, or on the 1st of each month.';
const GOAL_MESSAGE = 'Enter a positive goal. Use up to 6 decimals.';

type Settings = { title: string; metric: string; goal: string; reset: ResetChoice; resetDay: number };
type ReminderSettings = { choice: ReminderChoice; day: number; time: Date };

// A row that shows or hides fades, and the rows below it slide.
const rowLayout = LinearTransition.duration(220).reduceMotion(ReduceMotion.System);
const rowEntering = FadeIn.duration(180).delay(80).reduceMotion(ReduceMotion.System);
const rowExiting = FadeOut.duration(120).reduceMotion(ReduceMotion.System);

const settingsOf = (counter?: ClientCounter): Settings => ({
    title: counter?.title ?? '',
    metric: counter?.metric ?? '',
    goal: String(counter?.goal ?? ''),
    reset: counter?.resetInterval ?? 'NEVER',
    resetDay: counter?.resetWeekday ?? MONDAY,
});

function reminderSettingsOf(reminder?: Reminder): ReminderSettings {
    const time = new Date();
    time.setHours(reminder?.hour ?? 9, reminder?.minute ?? 0, 0, 0);
    const days = reminder?.weekdays ?? [];
    return {
        choice: days.length === 0 ? 'NEVER' : days.length === 7 ? 'DAILY' : 'WEEKLY',
        // A new weekly reminder starts with the day of today.
        day: days.length > 0 && days.length < 7 ? days[0] : new Date().getDay() + 1,
        time,
    };
}

const reminderOf = ({ choice, day, time }: ReminderSettings): Reminder | null =>
    choice === 'NEVER'
        ? null
        : {
              hour: time.getHours(),
              minute: time.getMinutes(),
              weekdays: choice === 'DAILY' ? DAY_OPTIONS.map((option) => option.value) : [day],
          };

// The goal as a number, null for no goal, or undefined for text that is not a goal.
function parseGoal(text: string) {
    const value = text.trim().replace(',', '.');
    if (!value) return null;
    const goal = Number(value);
    return /^(?:\d+\.?\d*|\.\d+)$/.test(value) && counterGoalSchema.safeParse(goal).success ? goal : undefined;
}

type CounterFormProps = {
    visible: boolean;
    counter?: ClientCounter;
    onCancel: () => void;
    onDone: () => void;
};

export function CounterForm({ visible, counter, onCancel, onDone }: CounterFormProps) {
    const counterState = useCounters();
    const insets = useSafeAreaInsets();
    const [settings, setSettings] = useState(() => settingsOf(counter));
    // A reminder stays on this device. It does not go to the server with the other settings.
    const savedReminder = counter && counterState.reminders[counter.id];
    const [reminder, setReminder] = useState(() => reminderSettingsOf(savedReminder));
    const [errorMessage, setErrorMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const scrollRef = useRef<ScrollView>(null);
    // The settings that the counter has now. A save sends only the settings that differ from these.
    const saved = useRef(settings);

    const [wasVisible, setWasVisible] = useState(visible);

    if (visible !== wasVisible) {
        setWasVisible(visible);
        if (visible) {
            setSettings(settingsOf(counter));
            setReminder(reminderSettingsOf(savedReminder));
            setErrorMessage('');
        }
    }

    useEffect(() => {
        if (visible) saved.current = settingsOf(counter);
    }, [visible, counter]);

    useEffect(() => {
        // The error shows below the fields. Scroll so that it is visible.
        if (errorMessage) scrollRef.current?.scrollToEnd();
    }, [errorMessage]);

    // An existing counter saves each change. An empty name and an invalid goal are not saved.
    async function save(next: Settings) {
        if (!counter) return;
        const last = saved.current;
        const title = next.title.trim();
        const metric = next.metric.trim();
        const goal = parseGoal(next.goal);
        const changes: UpdateCounterRequest = {};
        if (title && title !== last.title) changes.title = title;
        if (metric !== last.metric) changes.metric = metric;
        if (goal !== undefined && goal !== parseGoal(last.goal)) changes.goal = goal;
        if (next.reset !== last.reset || (next.reset === 'WEEKLY' && next.resetDay !== last.resetDay)) {
            changes.resetInterval = next.reset === 'NEVER' ? null : next.reset;
            changes.resetWeekday = next.reset === 'WEEKLY' ? next.resetDay : null;
        }
        setErrorMessage(goal === undefined ? GOAL_MESSAGE : '');
        if (!Object.keys(changes).length) return;

        saved.current = {
            title: changes.title ?? last.title,
            metric,
            goal: goal === undefined ? last.goal : next.goal,
            reset: next.reset,
            resetDay: next.resetDay,
        };
        const result = await counterState.updateCounter(counter.id, changes);
        if (!result.success) {
            // The next save sends these changes again.
            saved.current = last;
            setErrorMessage(result.message);
        }
    }

    // When the sheet or the app closes, an empty name returns to the name from before the sheet opened.
    const saveOnClose = () =>
        void save(settings.title.trim() ? settings : { ...settings, title: counter?.title ?? '' });

    useEffect(() => {
        if (!visible || !counter) return;
        const subscription = AppState.addEventListener('change', (state) => {
            if (state !== 'active') saveOnClose();
        });
        return () => subscription.remove();
    });

    function change(patch: Partial<Settings>, saveNow = false) {
        const next = { ...settings, ...patch };
        setSettings(next);
        if (saveNow) void save(next);
    }

    // The reminder of an existing counter saves each change. A new counter saves it with Add.
    async function changeReminder(patch: Partial<ReminderSettings>) {
        const last = reminder;
        const next = { ...reminder, ...patch };
        setReminder(next);
        if (!counter) return;
        const result = await counterState.setReminder(counter.id, reminderOf(next));
        if (!result.success) setReminder(last);
        setErrorMessage(result.success ? '' : result.message);
    }

    function dismiss() {
        if (loading) return;
        saveOnClose();
        onCancel();
    }

    async function add() {
        if (loading) return;
        const goal = parseGoal(settings.goal);
        if (!settings.title.trim() || goal === undefined) {
            setErrorMessage(settings.title.trim() ? GOAL_MESSAGE : 'Name is required.');
            return;
        }

        hapticFeedback();
        setLoading(true);
        setErrorMessage('');
        const result = await counterState.createCounter(
            settings.title,
            '#000000' as HexColor,
            settings.metric,
            {
                goal,
                resetInterval: settings.reset === 'NEVER' ? null : settings.reset,
                resetWeekday: settings.reset === 'WEEKLY' ? settings.resetDay : null,
            },
            reminderOf(reminder),
        );
        setLoading(false);

        if (!result.success) {
            setErrorMessage(result.message);
            return;
        }

        onDone();
    }

    // A text field of an existing counter saves when the keyboard leaves it. A new counter uses Add.
    const textField = counter
        ? { onBlur: () => void save(settings) }
        : { onSubmitEditing: () => void add(), editable: !loading };

    return (
        <CounterSheet
            visible={visible}
            loading={loading}
            onDismiss={dismiss}
            footer={
                counter ? (
                    <View style={{ height: Math.max(16, insets.bottom) }} />
                ) : (
                    <View style={[styles.actions, { paddingBottom: Math.max(16, insets.bottom) }]}>
                        <Pressable
                            accessibilityRole='button'
                            disabled={loading}
                            onPress={() => void add()}
                            style={({ pressed }) => [
                                styles.primaryButton,
                                pressed && styles.primaryPressed,
                                loading && styles.disabled,
                            ]}
                            testID='counter-form-submit'
                        >
                            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.primaryText}>
                                {loading ? 'Saving…' : 'Add'}
                            </Text>
                        </Pressable>
                    </View>
                )
            }
        >
            <View style={styles.sheet}>
                <Text
                    accessibilityRole='header'
                    aria-level={2}
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    style={styles.heading}
                >
                    {counter ? 'Update Counter' : 'New Counter'}
                </Text>

                <ScrollView
                    ref={scrollRef}
                    contentContainerStyle={styles.form}
                    keyboardShouldPersistTaps='handled'
                    keyboardDismissMode={Platform.select({ ios: 'interactive', android: 'on-drag', default: 'none' })}
                    testID='counter-form-scroll'
                >
                    <FormField
                        {...textField}
                        label='Name'
                        maxLength={COUNTER_TITLE_MAX_LENGTH}
                        onChangeText={(title) => change({ title })}
                        placeholder='Counter name'
                        returnKeyType='done'
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        testID='counter-title'
                        value={settings.title}
                    />

                    <FormField
                        {...textField}
                        label='Metric'
                        value={settings.metric}
                        onChangeText={(metric) => change({ metric })}
                        placeholder='Unit'
                        maxLength={80}
                        returnKeyType='done'
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        testID='counter-metric'
                    />

                    <FormField
                        {...textField}
                        label='Goal'
                        value={settings.goal}
                        onChangeText={(goal) => change({ goal })}
                        placeholder='Number to reach'
                        inputMode='decimal'
                        keyboardType='decimal-pad'
                        // iOS shows its own Done bar above this keypad. Done hides the keypad and does not add the counter.
                        returnKeyType='done'
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        onSubmitEditing={Platform.OS === 'ios' ? undefined : textField.onSubmitEditing}
                        testID='counter-goal'
                    />

                    <Animated.View layout={rowLayout} style={styles.group}>
                        <View style={styles.labelRow}>
                            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.label}>
                                Reset
                            </Text>
                            <InfoTip label='About reset' text={RESET_INFO} testID='counter-reset-info' />
                        </View>
                        <SegmentedControl
                            label='Reset'
                            selected={settings.reset}
                            options={RESET_OPTIONS}
                            onSelect={(reset) => change({ reset }, true)}
                            disabled={loading}
                            testID='counter-reset'
                        />
                        {settings.reset === 'WEEKLY' && (
                            <Animated.View entering={rowEntering} exiting={rowExiting}>
                                <SegmentedControl
                                    label='Reset day'
                                    selected={settings.resetDay}
                                    options={DAY_OPTIONS}
                                    onSelect={(resetDay) => change({ resetDay }, true)}
                                    disabled={loading}
                                    testID='counter-reset-day'
                                />
                            </Animated.View>
                        )}
                    </Animated.View>

                    {counterState.remindersSupported && (
                        <Animated.View layout={rowLayout} style={styles.group}>
                            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.label}>
                                Reminder
                            </Text>
                            <SegmentedControl
                                label='Reminder'
                                selected={reminder.choice}
                                options={REMINDER_OPTIONS}
                                onSelect={(choice) => void changeReminder({ choice })}
                                disabled={loading}
                                testID='counter-reminder'
                            />
                            {reminder.choice === 'WEEKLY' && (
                                <Animated.View entering={rowEntering} exiting={rowExiting}>
                                    <SegmentedControl
                                        label='Reminder day'
                                        selected={reminder.day}
                                        options={DAY_OPTIONS}
                                        onSelect={(day) => void changeReminder({ day })}
                                        disabled={loading}
                                        testID='counter-reminder-day'
                                    />
                                </Animated.View>
                            )}
                            {reminder.choice !== 'NEVER' && (
                                <Animated.View
                                    entering={rowEntering}
                                    exiting={rowExiting}
                                    layout={rowLayout}
                                    style={styles.timeRow}
                                >
                                    <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.label}>
                                        Time
                                    </Text>
                                    <ReminderTimePicker
                                        value={reminder.time}
                                        onChange={(time) => void changeReminder({ time })}
                                    />
                                </Animated.View>
                            )}
                        </Animated.View>
                    )}

                    {Boolean(errorMessage) && (
                        <View
                            accessibilityLiveRegion='polite'
                            accessibilityRole='alert'
                            style={styles.errorBox}
                            testID='counter-form-error'
                        >
                            <MessageText style={styles.errorText}>{errorMessage}</MessageText>
                            {errorMessage === REMINDER_PERMISSION_MESSAGE && (
                                <Pressable
                                    accessibilityRole='button'
                                    onPress={() => void ReminderScheduler.openSettings()}
                                    style={styles.settingsButton}
                                    testID='counter-reminder-settings'
                                >
                                    <Text style={styles.settingsText}>Open Settings</Text>
                                </Pressable>
                            )}
                        </View>
                    )}
                </ScrollView>
            </View>
        </CounterSheet>
    );
}

const styles = StyleSheet.create({
    sheet: {
        ...(Platform.OS === 'web' ? { flexShrink: 1 } : { flex: 1 }),
        backgroundColor: colors.surface,
    },
    heading: {
        padding: 22,
        color: colors.text,
        fontFamily: fonts.display,
        fontSize: 24,
        fontWeight: '800',
        textAlign: 'center',
    },
    form: {
        paddingHorizontal: 22,
        paddingBottom: 8,
    },
    // A setting with more than one control.
    group: { gap: 7, marginBottom: 18 },
    // The row sits above the control below it, so the information bubble can cover that control.
    labelRow: { zIndex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
    label: { color: colors.text, fontSize: 14, fontWeight: '600' },
    timeRow: {
        minHeight: 44,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    errorBox: {
        padding: 12,
        marginTop: 8,
        backgroundColor: colors.dangerSurface,
        borderRadius: 8,
    },
    errorText: {
        color: colors.danger,
        fontSize: 14,
    },
    settingsButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
    settingsText: { color: colors.link, fontSize: 15, fontWeight: '600' },
    actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        paddingHorizontal: 22,
        paddingTop: 12,
    },
    primaryButton: {
        minWidth: 108,
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 18,
        backgroundColor: colors.primary,
        borderRadius: 10,
    },
    primaryPressed: {
        backgroundColor: colors.primaryPressed,
    },
    primaryText: {
        color: colors.onPrimary,
        fontFamily: fonts.display,
        fontSize: 15,
        fontWeight: '700',
    },
    disabled: {
        opacity: 0.65,
    },
});
