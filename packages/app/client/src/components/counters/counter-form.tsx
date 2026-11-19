import { useEffect, useRef, useState } from 'react';
import { COUNTER_TITLE_MAX_LENGTH, counterGoalSchema } from '@tally/core/client';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';
import { hapticFeedback } from '../../infra/feedback/haptics';
import { useCounters } from '../../contexts/counter-context';
import { FormField, styles as formStyles } from '../shared/auth-form';
import { CounterSheet } from './counter-sheet';
import { InfoTip } from '../shared/info-tip';
import { MessageText } from '../shared/message-text';
import { SegmentedControl } from '../shared/segmented-control';

import type { ClientCounter, HexColor, ResetIntervalType, UpdateCounterRequest } from '@tally/core/client';

type ResetChoice = ResetIntervalType | 'NEVER';
const RESET_OPTIONS = [
    { value: 'NEVER', label: 'Never' },
    { value: 'DAILY', label: 'Daily' },
    { value: 'WEEKLY', label: 'Weekly' },
    { value: 'MONTHLY', label: 'Monthly' },
] as const satisfies readonly { value: ResetChoice; label: string }[];
const RESET_INFO =
    'The count returns to 0 at midnight: each day, each Monday for a weekly reset, or on the 1st of each month.';
const GOAL_MESSAGE = 'Enter a positive goal. Use up to 6 decimals.';

type Settings = { title: string; metric: string; goal: string; reset: ResetChoice };

const settingsOf = (counter?: ClientCounter): Settings => ({
    title: counter?.title ?? '',
    metric: counter?.metric ?? '',
    goal: String(counter?.goal ?? ''),
    reset: counter?.resetInterval ?? 'NEVER',
});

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
        if (next.reset !== last.reset) changes.resetInterval = next.reset === 'NEVER' ? null : next.reset;
        setErrorMessage(goal === undefined ? GOAL_MESSAGE : '');
        if (!Object.keys(changes).length) return;

        saved.current = {
            title: changes.title ?? last.title,
            metric,
            goal: goal === undefined ? last.goal : next.goal,
            reset: next.reset,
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
        const result = await counterState.createCounter(settings.title, '#000000' as HexColor, settings.metric, {
            goal,
            resetInterval: settings.reset === 'NEVER' ? null : settings.reset,
        });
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
            // The height that shows all fields. Change it when the form gains or loses a field.
            height={counter ? 520 : 580}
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
                            <Text style={styles.primaryText}>{loading ? 'Saving…' : 'Add'}</Text>
                        </Pressable>
                    </View>
                )
            }
        >
            <View style={styles.sheet}>
                <Text accessibilityRole='header' aria-level={2} style={styles.heading}>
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
                        onSubmitEditing={Platform.OS === 'ios' ? undefined : textField.onSubmitEditing}
                        testID='counter-goal'
                    />

                    <View style={formStyles.field}>
                        <View style={styles.labelRow}>
                            <Text style={styles.label}>Reset</Text>
                            <InfoTip label='About reset' text={RESET_INFO} testID='counter-reset-info' />
                        </View>
                        <SegmentedControl
                            label='Reset'
                            value={settings.reset}
                            options={RESET_OPTIONS}
                            onChange={(reset) => change({ reset }, true)}
                            disabled={loading}
                            testID='counter-reset'
                        />
                    </View>

                    {Boolean(errorMessage) && (
                        <View
                            accessibilityLiveRegion='polite'
                            accessibilityRole='alert'
                            style={styles.errorBox}
                            testID='counter-form-error'
                        >
                            <MessageText style={styles.errorText}>{errorMessage}</MessageText>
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
    // The row sits above the control below it, so the information bubble can cover that control.
    labelRow: { zIndex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 7 },
    label: { color: colors.text, fontSize: 14, fontWeight: '600' },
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
