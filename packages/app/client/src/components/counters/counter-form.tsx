import { useEffect, useRef, useState } from 'react';
import { COUNTER_TITLE_MAX_LENGTH, counterGoalSchema } from '@tally/core/client';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';
import { hapticFeedback } from '../../infra/feedback/haptics';
import { useCounters } from '../../contexts/counter-context';
import { FormField, styles as formStyles } from '../shared/auth-form';
import { CounterSheet } from './counter-sheet';
import { MessageText } from '../shared/message-text';
import { SegmentedControl } from '../shared/segmented-control';

import type { ClientCounter, HexColor, ResetIntervalType } from '@tally/core/client';

type ResetChoice = ResetIntervalType | 'NEVER';
const RESET_OPTIONS = [
    { value: 'NEVER', label: 'Never' },
    { value: 'DAILY', label: 'Daily' },
    { value: 'WEEKLY', label: 'Weekly' },
    { value: 'MONTHLY', label: 'Monthly' },
] as const satisfies readonly { value: ResetChoice; label: string }[];
const RESET_HELP: Record<ResetChoice, string | null> = {
    NEVER: null,
    DAILY: 'The count returns to 0 at midnight.',
    WEEKLY: 'The count returns to 0 at midnight each Monday.',
    MONTHLY: 'The count returns to 0 at midnight on the 1st.',
};

type CounterFormProps = {
    visible: boolean;
    counter?: ClientCounter;
    onCancel: () => void;
    onDone: () => void;
};

export function CounterForm({ visible, counter, onCancel, onDone }: CounterFormProps) {
    const counterState = useCounters();
    const insets = useSafeAreaInsets();
    const [title, setTitle] = useState(counter?.title || '');
    const [metric, setMetric] = useState(counter?.metric || '');
    const [goal, setGoal] = useState(String(counter?.goal ?? ''));
    const [reset, setReset] = useState<ResetChoice>(counter?.resetInterval ?? 'NEVER');
    const [errorMessage, setErrorMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const scrollRef = useRef<ScrollView>(null);

    const [wasVisible, setWasVisible] = useState(visible);

    if (visible !== wasVisible) {
        setWasVisible(visible);
        if (visible) {
            setTitle(counter?.title || '');
            setMetric(counter?.metric || '');
            setGoal(String(counter?.goal ?? ''));
            setReset(counter?.resetInterval ?? 'NEVER');
            setErrorMessage('');
        }
    }

    useEffect(() => {
        // The error shows below the fields. Scroll so that it is visible.
        if (errorMessage) scrollRef.current?.scrollToEnd();
    }, [errorMessage]);

    function dismiss() {
        if (!loading) onCancel();
    }

    async function submit() {
        if (loading) return;
        if (!title.trim()) {
            setErrorMessage('Name is required.');
            return;
        }
        const goalText = goal.trim().replace(',', '.');
        const goalValue = goalText ? Number(goalText) : null;
        if (goalText && !(/^(?:\d+\.?\d*|\.\d+)$/.test(goalText) && counterGoalSchema.safeParse(goalValue).success)) {
            setErrorMessage('Enter a positive goal. Use up to 6 decimals.');
            return;
        }

        const resetInterval = reset === 'NEVER' ? null : reset;

        hapticFeedback();
        setLoading(true);
        setErrorMessage('');
        const result = counter
            ? await counterState.updateCounter(counter.id, {
                  title,
                  metric,
                  // Send a setting only when it changed. A stale form must not undo another member's edit.
                  ...(goalValue !== (counter.goal ?? null) && { goal: goalValue }),
                  ...(resetInterval !== (counter.resetInterval ?? null) && { resetInterval }),
              })
            : await counterState.createCounter(title, '#000000' as HexColor, metric, {
                  goal: goalValue,
                  resetInterval,
              });
        setLoading(false);

        if (!result.success) {
            setErrorMessage(result.message);
            return;
        }

        onDone();
    }

    return (
        <CounterSheet
            visible={visible}
            loading={loading}
            onDismiss={dismiss}
            // The height that shows all fields. Change it when the form gains or loses a field.
            height={600}
            footer={
                <View style={[styles.actions, { paddingBottom: Math.max(16, insets.bottom) }]}>
                    <Pressable
                        accessibilityRole='button'
                        disabled={loading}
                        onPress={() => {
                            hapticFeedback();
                            dismiss();
                        }}
                        style={({ pressed }) => [styles.secondaryButton, pressed && styles.secondaryPressed]}
                        testID='counter-form-cancel'
                    >
                        <Text style={styles.secondaryText}>Cancel</Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole='button'
                        disabled={loading}
                        onPress={() => void submit()}
                        style={({ pressed }) => [
                            styles.primaryButton,
                            pressed && styles.primaryPressed,
                            loading && styles.disabled,
                        ]}
                        testID='counter-form-submit'
                    >
                        <Text style={styles.primaryText}>{loading ? 'Saving…' : counter ? 'Update' : 'Add'}</Text>
                    </Pressable>
                </View>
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
                        editable={!loading}
                        label='Name'
                        maxLength={COUNTER_TITLE_MAX_LENGTH}
                        onChangeText={setTitle}
                        onSubmitEditing={() => void submit()}
                        placeholder='Counter name'
                        returnKeyType='done'
                        testID='counter-title'
                        value={title}
                    />

                    <FormField
                        editable={!loading}
                        label='Metric (optional)'
                        value={metric}
                        onChangeText={setMetric}
                        placeholder='Unit'
                        maxLength={80}
                        returnKeyType='done'
                        onSubmitEditing={() => void submit()}
                        testID='counter-metric'
                    />

                    <FormField
                        editable={!loading}
                        label='Goal (optional)'
                        value={goal}
                        onChangeText={setGoal}
                        placeholder='Number to reach'
                        inputMode='decimal'
                        keyboardType='decimal-pad'
                        // iOS shows its own Done bar above this keypad. Done hides the keypad and does not save.
                        returnKeyType='done'
                        onSubmitEditing={Platform.OS === 'ios' ? undefined : () => void submit()}
                        testID='counter-goal'
                    />

                    <View style={formStyles.field}>
                        <Text style={formStyles.label}>Reset</Text>
                        <SegmentedControl
                            label='Reset'
                            value={reset}
                            options={RESET_OPTIONS}
                            onChange={setReset}
                            disabled={loading}
                            testID='counter-reset'
                        />
                        {RESET_HELP[reset] && (
                            <Text style={formStyles.helpText} testID='counter-reset-help'>
                                {RESET_HELP[reset]}
                            </Text>
                        )}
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
    secondaryButton: {
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 18,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 10,
    },
    secondaryPressed: {
        backgroundColor: colors.input,
    },
    secondaryText: {
        color: colors.text,
        fontFamily: fonts.display,
        fontSize: 15,
        fontWeight: '700',
    },
    disabled: {
        opacity: 0.65,
    },
});
