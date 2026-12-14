import { useState } from 'react';
import { addCounterAmount, counterIncrementSchema, counterValueSchema } from '@tally/core/client';
import { Keyboard, Platform, Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text, TextInput } from '../shared/text';
import { colors } from '../../theme/colors';
import { hapticFeedback } from '../../infra/feedback/haptics';
import { useCounters } from '../../contexts/counter-context';
import { Dialog } from '../shared/dialog';
import { CounterStepper, counterNumberStyle } from './counter-stepper';
import { ToolbarButton } from '../shared/toolbar-button';

import type { ClientCounter } from '@tally/core/client';

export function CounterValueDialog({
    counter,
    field,
    onClose,
}: {
    counter: ClientCounter;
    field: 'count' | 'increment';
    onClose: () => void;
}) {
    const { counters, updateCounter, incrementCounter } = useCounters();
    const isIncrement = field === 'increment';
    const [draft, setDraft] = useState(String(counter[field] ?? 1));
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [signChanges, setSignChanges] = useState(0);
    const value = Number(draft.trim().replace(',', '.'));
    const valid =
        /^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(draft.trim()) &&
        (isIncrement ? counterIncrementSchema : counterValueSchema).safeParse(value).success;

    function finishEditing() {
        Keyboard.dismiss();
        if (valid) setEditing(false);
    }

    async function save() {
        if (saving) return;
        if (!valid) {
            setError(
                /^-?\d*[.,]\d{7,}$/.test(draft.trim())
                    ? 'Use up to 6 decimals'
                    : isIncrement
                      ? 'Use a number above 0'
                      : 'Use a number',
            );
            return;
        }
        // Apply the change from the opened value, preserving taps received while editing.
        // After a reset, the opened value is from a period that ended, so the count of now is the base.
        const current = counters.find((item) => item.id === counter.id);
        const base = current && current.periodStart !== counter.periodStart ? current : counter;
        const amount = addCounterAmount(value, -base.count);
        if (!isIncrement && !counterValueSchema.safeParse(amount).success) {
            setError('Count limit reached');
            return;
        }
        if (!isIncrement && amount === 0) {
            onClose();
            return;
        }
        setSaving(true);
        const result = isIncrement
            ? await updateCounter(counter.id, { increment: value })
            : await incrementCounter(counter.id, amount);
        setSaving(false);
        if (result.success) onClose();
        else setError(result.message);
    }

    // The keypad of iOS has no minus key.
    const signButton = !isIncrement && (
        <Pressable
            accessibilityRole='button'
            accessibilityLabel={draft.trim().startsWith('-') ? 'Make positive' : 'Make negative'}
            disabled={saving}
            onPress={() => {
                hapticFeedback();
                const text = draft.trim();
                setDraft(text.startsWith('-') ? text.slice(1) : `-${text}`);
                setSignChanges((count) => count + 1);
                setError('');
            }}
            style={({ pressed }) => [styles.sign, pressed && styles.signPressed]}
            testID='counter-count-toggle-sign'
        >
            <Svg aria-hidden width={22} height={22} viewBox='0 0 24 24' fill='none'>
                <Path d='M12 4v10M7 9h10M7 19h10' stroke={colors.muted} strokeWidth={2} strokeLinecap='round' />
            </Svg>
        </Pressable>
    );

    return (
        <Dialog
            visible
            dismissOnBackdropPress
            onShow={() => {
                if (!isIncrement) setEditing(true);
            }}
            onRequestClose={() => {
                if (!saving) onClose();
            }}
            title={isIncrement ? 'Increment' : 'Count'}
            description={isIncrement ? 'Amount added or removed' : undefined}
            testID={`counter-${field}-dialog`}
            leadingAction={
                <ToolbarButton
                    label={`Cancel ${field} changes`}
                    icon='close'
                    disabled={saving}
                    onPress={onClose}
                    testID={`counter-${field}-cancel`}
                />
            }
            trailingAction={
                <ToolbarButton
                    label={saving ? `Saving ${field}` : `Save ${field}`}
                    icon='check'
                    disabled={saving}
                    onPress={() => void save()}
                    testID={`counter-${field}-save`}
                />
            }
        >
            <CounterStepper
                value={value}
                label={field}
                increment={isIncrement ? 1 : (counter.increment ?? 1)}
                minimum={isIncrement ? 0.000001 : undefined}
                disabled={saving || !valid}
                testID={`${field}-editor`}
                onEditValue={() => setEditing(true)}
                onIncrement={(amount) => {
                    setDraft(String(addCounterAmount(value, amount)));
                    setEditing(false);
                    setError('');
                }}
            >
                {editing && (
                    <TextInput
                        // iOS gives a field the width of its text from before a change that the app made.
                        // A new field after a sign change has the width of its text.
                        key={signChanges}
                        accessibilityLabel={isIncrement ? 'Increment value' : 'Counter value'}
                        autoFocus
                        selectTextOnFocus={signChanges === 0}
                        inputMode={isIncrement || Platform.OS === 'web' ? 'decimal' : undefined}
                        keyboardType={isIncrement ? 'decimal-pad' : 'numeric'}
                        returnKeyType='done'
                        value={draft}
                        onChangeText={(text) => {
                            setDraft(text);
                            setError('');
                        }}
                        editable={!saving}
                        style={[counterNumberStyle, styles.input]}
                        onSubmitEditing={finishEditing}
                        testID={`counter-${field}-value`}
                    />
                )}
            </CounterStepper>
            {Boolean(error) && (
                <Text
                    accessibilityRole='alert'
                    accessibilityLiveRegion='polite'
                    style={styles.error}
                    testID={`counter-${field}-error`}
                >
                    {error}
                </Text>
            )}
            {signButton}
        </Dialog>
    );
}

const styles = StyleSheet.create({
    // In the bottom left corner of the panel, in line with the Cancel button above it.
    sign: {
        width: 48,
        height: 44,
        marginTop: -8,
        marginBottom: -24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    signPressed: { opacity: 0.6 },
    input: {
        minHeight: 52,
        padding: 4,
        borderRadius: 9,
        borderWidth: 2,
        borderColor: colors.link,
        backgroundColor: colors.input,
    },
    error: { color: colors.danger, fontSize: 14, textAlign: 'center' },
});
