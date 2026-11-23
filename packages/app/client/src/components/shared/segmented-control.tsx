import { useId } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from './text';
import { colors } from '../../theme/colors';
import { hapticFeedback } from '../../infra/feedback/haptics';
import webStyles from './segmented-control.module.css';

import type { CSSProperties } from 'react';

export type SegmentedControlProps<Value extends string | number> = {
    label: string;
    // `name` is the spoken name of a short label, for example "Monday" for "M".
    options: readonly { value: Value; label: string; name?: string }[];
    selected: Value;
    onSelect: (value: Value) => void;
    disabled?: boolean;
    testID: string;
};

// One choice from a short row of options. iOS uses the system control in segmented-control.ios.tsx.
export function SegmentedControl<Value extends string | number>({
    label,
    options,
    selected,
    onSelect,
    disabled,
    testID,
}: SegmentedControlProps<Value>) {
    const name = useId();

    if (Platform.OS === 'web') {
        // Native inputs supply the arrow key and Space behavior.
        return (
            <div
                aria-label={label}
                className={webStyles.group}
                data-testid={testID}
                role='radiogroup'
                style={
                    {
                        '--columns': options.length,
                        '--field-background': colors.input,
                        '--field-border': colors.border,
                        '--field-focus': colors.link,
                        '--segment-text': colors.muted,
                        '--segment-hover': colors.surface,
                        '--segment-selected': colors.primary,
                        '--segment-selected-text': colors.onPrimary,
                    } as CSSProperties
                }
            >
                {options.map((option) => (
                    <label className={webStyles.segment} key={option.value}>
                        <input
                            aria-label={option.name}
                            checked={selected === option.value}
                            className={webStyles.input}
                            data-testid={`${testID}-${option.value}`}
                            disabled={disabled}
                            name={name}
                            onChange={() => onSelect(option.value)}
                            type='radio'
                            value={option.value}
                        />
                        <span className={webStyles.text}>{option.label}</span>
                    </label>
                ))}
            </div>
        );
    }

    return (
        <View accessibilityLabel={label} accessibilityRole='radiogroup' style={styles.group} testID={testID}>
            {options.map((option) => {
                const on = selected === option.value;
                return (
                    <Pressable
                        key={option.value}
                        accessibilityLabel={option.name}
                        accessibilityRole='radio'
                        accessibilityState={{ checked: on, disabled: Boolean(disabled) }}
                        disabled={disabled}
                        onPress={() => {
                            if (on) return;
                            hapticFeedback();
                            onSelect(option.value);
                        }}
                        style={({ pressed }) => [
                            styles.segment,
                            on && styles.selected,
                            pressed && !on && styles.pressed,
                            disabled && styles.disabled,
                        ]}
                        testID={`${testID}-${option.value}`}
                    >
                        {/* As on iOS, the control keeps its size at every text size. */}
                        <Text
                            allowFontScaling={false}
                            numberOfLines={1}
                            style={[styles.text, on && styles.selectedText]}
                        >
                            {option.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    group: {
        flexDirection: 'row',
        gap: 4,
        padding: 4,
        backgroundColor: colors.input,
        borderWidth: 2,
        borderColor: colors.border,
        borderRadius: 10,
    },
    segment: {
        flex: 1,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 4,
        borderRadius: 6,
    },
    selected: { backgroundColor: colors.primary },
    pressed: { backgroundColor: colors.surface },
    disabled: { opacity: 0.65 },
    text: { color: colors.muted, fontSize: 15, fontWeight: '600' },
    selectedText: { color: colors.onPrimary },
});
