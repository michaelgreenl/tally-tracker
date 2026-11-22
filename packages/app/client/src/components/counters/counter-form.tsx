import { useEffect, useRef, useState } from 'react';
import { COUNTER_TITLE_MAX_LENGTH, counterGoalSchema, MONDAY, updateNeededMessage } from '@tally/core/client';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme/colors';
import { fonts, MAX_FONT_SCALE } from '../../theme/fonts';
import { hapticFeedback } from '../../infra/feedback/haptics';
import { ReminderScheduler } from '../../infra/notifications/reminder-scheduler';
import { useCounters } from '../../contexts/counter-context';
import { useSession } from '../../contexts/session-context';
import { CounterService } from '../../services/counters/counter.service';
import { REMINDER_LIMIT_MESSAGE, REMINDER_PERMISSION_MESSAGE } from '../../utils/reminders';
import { FieldLabel, FormField } from '../shared/auth-form';
import { CounterSheet } from './counter-sheet';
import { InfoTip } from '../shared/info-tip';
import { MenuPicker } from '../shared/menu-picker';
import { SegmentedControl } from '../shared/segmented-control';
import { TimePicker } from '../shared/time-picker';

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
const MONTH_DAY_OPTIONS = Array.from({ length: 31 }, (_, index) => ({ value: index + 1, label: String(index + 1) }));
const RESET_INFO = 'The count goes back to 0 at the reset time.';
// Android has no time picker or menu picker yet. Its resets stay at midnight and on the 1st.
const hasPickers = Platform.OS !== 'android';

// Times are minutes after midnight.
type Settings = {
    title: string;
    metric: string;
    goal: string;
    reset: ResetChoice;
    resetDay: number;
    resetMonthDay: number;
    resetMinute: number;
};
type ReminderSettings = { choice: ReminderChoice; day: number; minute: number };
// An error shows next to the label of its setting. `form` is for the Add button.
type Field = 'title' | 'metric' | 'goal' | 'reset' | 'reminder' | 'form';
const FIELD_OF: Record<keyof Settings, Field> = {
    title: 'title',
    metric: 'metric',
    goal: 'goal',
    reset: 'reset',
    resetDay: 'reset',
    resetMonthDay: 'reset',
    resetMinute: 'reset',
};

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
    resetMonthDay: counter?.resetMonthDay ?? 1,
    resetMinute: counter?.resetMinute ?? 0,
});

// The rule that a save sends. Each interval keeps only the parts that it uses.
const resetRuleOf = ({ reset, resetDay, resetMonthDay, resetMinute }: Settings) => ({
    resetInterval: reset === 'NEVER' ? null : reset,
    resetWeekday: reset === 'WEEKLY' ? resetDay : null,
    resetMonthDay: reset === 'MONTHLY' ? resetMonthDay : null,
    resetMinute: reset === 'NEVER' ? null : resetMinute,
});
const RESET_KEYS = ['reset', 'resetDay', 'resetMonthDay', 'resetMinute'] as const;

function reminderSettingsOf(reminder?: Reminder): ReminderSettings {
    const days = reminder?.weekdays ?? [];
    return {
        choice: days.length === 0 ? 'NEVER' : days.length === 7 ? 'DAILY' : 'WEEKLY',
        // A new weekly reminder starts with the day of today.
        day: days.length > 0 && days.length < 7 ? days[0] : new Date().getDay() + 1,
        minute: (reminder?.hour ?? 9) * 60 + (reminder?.minute ?? 0),
    };
}

const reminderOf = ({ choice, day, minute }: ReminderSettings): Reminder | null =>
    choice === 'NEVER'
        ? null
        : {
              hour: Math.floor(minute / 60),
              minute: minute % 60,
              weekdays: choice === 'DAILY' ? DAY_OPTIONS.map((option) => option.value) : [day],
          };

const goalError = (text: string) =>
    /^\d*[.,]\d{7,}$/.test(text.trim()) ? 'Use up to 6 decimals' : 'Use a number above 0';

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
    const userId = useSession().user?.id;
    const insets = useSafeAreaInsets();
    // A shared counter gets its first reset only when each member has an updated app.
    // The server refuses the change in the same cases.
    const gatedId = visible && counter?.type === 'SHARED' && !counter.resetInterval ? counter.id : '';
    const [block, setBlock] = useState({ counterId: '', message: '' });
    const resetBlock = block.counterId === gatedId ? block.message : '';

    useEffect(() => {
        if (!gatedId) return;
        let current = true;
        void CounterService.members(gatedId)
            .then(({ data }) => {
                const behind = (data ?? []).filter((member) => member.needsUpdate);
                const others = behind.filter((member) => member.id !== userId).map((member) => member.username);
                if (current)
                    setBlock({ counterId: gatedId, message: behind.length ? updateNeededMessage(others) : '' });
            })
            // Without an answer, the server checks the members when the change syncs.
            .catch(() => undefined);
        return () => {
            current = false;
        };
    }, [gatedId, userId]);
    const [settings, setSettings] = useState(() => settingsOf(counter));
    // A reminder stays on this device. It does not go to the server with the other settings.
    const savedReminder = counter && counterState.reminders[counter.id];
    const [reminder, setReminder] = useState(() => reminderSettingsOf(savedReminder));
    const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
    const setError = (field: Field, message = '') => setErrors((current) => ({ ...current, [field]: message }));
    const [loading, setLoading] = useState(false);
    // The settings that the counter has now. A save sends only the settings that differ from these.
    const saved = useRef(settings);
    const soon = useRef<ReturnType<typeof setTimeout>>(undefined);

    const [wasVisible, setWasVisible] = useState(visible);

    if (visible !== wasVisible) {
        setWasVisible(visible);
        if (visible) {
            setSettings(settingsOf(counter));
            setReminder(reminderSettingsOf(savedReminder));
            setErrors({});
        }
    }

    useEffect(() => {
        if (visible) saved.current = settingsOf(counter);
    }, [visible, counter]);

    // An existing counter saves each change. An empty name and an invalid goal are not saved.
    // A failure shows next to `field`, the setting that the user changed.
    async function save(next: Settings, field: Field) {
        if (!counter) return;
        const last = saved.current;
        const title = next.title.trim();
        const metric = next.metric.trim();
        const goal = parseGoal(next.goal);
        const changes: UpdateCounterRequest = {};
        if (title && title !== last.title) changes.title = title;
        if (metric !== last.metric) changes.metric = metric;
        if (goal !== undefined && goal !== parseGoal(last.goal)) changes.goal = goal;
        if (RESET_KEYS.some((key) => next[key] !== last[key])) Object.assign(changes, resetRuleOf(next));
        if (goal === undefined) setError('goal', goalError(next.goal));
        if (!Object.keys(changes).length) return;

        saved.current = {
            ...next,
            title: changes.title ?? last.title,
            metric,
            goal: goal === undefined ? last.goal : next.goal,
        };
        const result = await counterState.updateCounter(counter.id, changes);
        if (result.success) return;
        // The next save sends these changes again.
        saved.current = last;
        setError(field, result.message);
    }

    // When the sheet or the app closes, an empty name returns to the name from before the sheet opened.
    function saveOnClose() {
        clearTimeout(soon.current);
        void save(settings.title.trim() ? settings : { ...settings, title: counter?.title ?? '' }, 'title');
    }

    useEffect(() => {
        if (!visible || !counter) return;
        const subscription = AppState.addEventListener('change', (state) => {
            if (state !== 'active') saveOnClose();
        });
        return () => subscription.remove();
    });

    // Changes one setting. Its error goes away.
    function change(patch: Partial<Settings>, saves?: 'now' | 'soon') {
        const next = { ...settings, ...patch };
        const field = FIELD_OF[Object.keys(patch)[0] as keyof Settings];
        setSettings(next);
        setError(field);
        clearTimeout(soon.current);
        if (saves === 'now') void save(next, field);
        // A time picker sends a change for each step of its wheels. One save follows the last step.
        if (saves === 'soon') soon.current = setTimeout(() => void save(next, field), 600);
    }

    // The reminder of an existing counter saves each change. A new counter saves it with Add.
    async function changeReminder(patch: Partial<ReminderSettings>) {
        const last = reminder;
        const next = { ...reminder, ...patch };
        setReminder(next);
        setError('reminder');
        if (!counter) return;
        const result = await counterState.setReminder(counter.id, reminderOf(next));
        if (result.success) return;
        setReminder(last);
        setError('reminder', result.message);
    }

    function dismiss() {
        if (loading) return;
        saveOnClose();
        onCancel();
    }

    async function add() {
        if (loading) return;
        const goal = parseGoal(settings.goal);
        const title = settings.title.trim() ? '' : 'Required';
        if (title || goal === undefined) {
            setErrors({ title, goal: goal === undefined ? goalError(settings.goal) : '' });
            return;
        }

        hapticFeedback();
        setLoading(true);
        setErrors({});
        const result = await counterState.createCounter(
            settings.title,
            '#000000' as HexColor,
            settings.metric,
            { goal, ...resetRuleOf(settings) },
            reminderOf(reminder),
        );
        setLoading(false);

        if (!result.success) {
            const aboutReminder = [REMINDER_PERMISSION_MESSAGE, REMINDER_LIMIT_MESSAGE].includes(result.message);
            setError(aboutReminder ? 'reminder' : 'form', result.message);
            return;
        }

        onDone();
    }

    // A text field of an existing counter saves when the keyboard leaves it. A new counter uses Add.
    const textField = (field: Field) =>
        counter
            ? { onBlur: () => void save(settings, field) }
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
                        {Boolean(errors.form) && (
                            <Text
                                accessibilityLiveRegion='polite'
                                accessibilityRole='alert'
                                maxFontSizeMultiplier={MAX_FONT_SCALE}
                                numberOfLines={2}
                                style={styles.formError}
                                testID='counter-form-error'
                            >
                                {errors.form}
                            </Text>
                        )}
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
                    contentContainerStyle={styles.form}
                    keyboardShouldPersistTaps='handled'
                    keyboardDismissMode={Platform.select({ ios: 'interactive', android: 'on-drag', default: 'none' })}
                    testID='counter-form-scroll'
                >
                    <FormField
                        {...textField('title')}
                        label='Name'
                        error={errors.title}
                        maxLength={COUNTER_TITLE_MAX_LENGTH}
                        onChangeText={(title) => change({ title })}
                        placeholder='Counter name'
                        returnKeyType='done'
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        testID='counter-title'
                        value={settings.title}
                    />

                    <FormField
                        {...textField('metric')}
                        label='Metric'
                        error={errors.metric}
                        value={settings.metric}
                        onChangeText={(metric) => change({ metric })}
                        placeholder='Unit'
                        maxLength={80}
                        returnKeyType='done'
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        testID='counter-metric'
                    />

                    <FormField
                        {...textField('goal')}
                        label='Goal'
                        error={errors.goal}
                        value={settings.goal}
                        // The largest count has 9 digits before the decimal point.
                        onChangeText={(goal) => !/^\d{10}/.test(goal.trim()) && change({ goal })}
                        placeholder='Number to reach'
                        inputMode='decimal'
                        keyboardType='decimal-pad'
                        // iOS shows its own Done bar above this keypad. Done hides the keypad and does not add the counter.
                        returnKeyType='done'
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        onSubmitEditing={Platform.OS === 'ios' ? undefined : textField('goal').onSubmitEditing}
                        testID='counter-goal'
                    />

                    <Animated.View layout={rowLayout} style={styles.group}>
                        <FieldLabel
                            label='Reset'
                            error={errors.reset || resetBlock}
                            maxFontSizeMultiplier={MAX_FONT_SCALE}
                            style={styles.labelRow}
                            testID='counter-reset-error'
                        >
                            <InfoTip label='About reset' text={RESET_INFO} testID='counter-reset-info' />
                        </FieldLabel>
                        <SegmentedControl
                            label='Reset'
                            selected={settings.reset}
                            options={RESET_OPTIONS}
                            onSelect={(reset) => change({ reset }, 'now')}
                            disabled={loading || Boolean(resetBlock)}
                            testID='counter-reset'
                        />
                        {settings.reset === 'WEEKLY' && (
                            <Animated.View entering={rowEntering} exiting={rowExiting}>
                                <SegmentedControl
                                    label='Reset day'
                                    selected={settings.resetDay}
                                    options={DAY_OPTIONS}
                                    onSelect={(resetDay) => change({ resetDay }, 'now')}
                                    disabled={loading}
                                    testID='counter-reset-day'
                                />
                            </Animated.View>
                        )}
                        {settings.reset === 'MONTHLY' && hasPickers && (
                            <Animated.View entering={rowEntering} exiting={rowExiting} style={styles.pickerRow}>
                                <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.label}>
                                    Day
                                </Text>
                                <MenuPicker
                                    label='Reset day of the month'
                                    selected={settings.resetMonthDay}
                                    options={MONTH_DAY_OPTIONS}
                                    onSelect={(resetMonthDay) => change({ resetMonthDay }, 'now')}
                                    testID='counter-reset-month-day'
                                />
                            </Animated.View>
                        )}
                        {settings.reset !== 'NEVER' && hasPickers && (
                            <Animated.View
                                entering={rowEntering}
                                exiting={rowExiting}
                                layout={rowLayout}
                                style={styles.pickerRow}
                            >
                                <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.label}>
                                    Time
                                </Text>
                                <TimePicker
                                    label='Reset time'
                                    minute={settings.resetMinute}
                                    onChange={(resetMinute) => change({ resetMinute }, 'soon')}
                                    testID='counter-reset-time'
                                />
                            </Animated.View>
                        )}
                    </Animated.View>

                    {counterState.remindersSupported && (
                        <Animated.View layout={rowLayout} style={styles.group}>
                            <FieldLabel
                                label='Reminder'
                                error={errors.reminder}
                                onErrorPress={
                                    errors.reminder === REMINDER_PERMISSION_MESSAGE
                                        ? () => void ReminderScheduler.openSettings()
                                        : undefined
                                }
                                maxFontSizeMultiplier={MAX_FONT_SCALE}
                                style={styles.labelRow}
                                testID='counter-reminder-error'
                            />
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
                                    style={styles.pickerRow}
                                >
                                    <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.label}>
                                        Time
                                    </Text>
                                    <TimePicker
                                        label='Reminder time'
                                        minute={reminder.minute}
                                        onChange={(minute) => void changeReminder({ minute })}
                                        testID='counter-reminder-time'
                                    />
                                </Animated.View>
                            )}
                        </Animated.View>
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
    labelRow: { zIndex: 1, marginBottom: 0 },
    label: { color: colors.text, fontSize: 14, fontWeight: '600' },
    // A label with a picker at the end of the row.
    pickerRow: {
        minHeight: 36,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    formError: { flex: 1, color: colors.danger, fontSize: 13, fontWeight: '600' },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 12,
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
