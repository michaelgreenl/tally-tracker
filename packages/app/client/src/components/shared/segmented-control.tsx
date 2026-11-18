import { useId } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../../theme/colors';
import { hapticFeedback } from '../../infra/feedback/haptics';
import webStyles from './segmented-control.module.css';

import type { CSSProperties } from 'react';

type SegmentedControlProps<Value extends string> = {
    label: string;
    value: Value;
    options: readonly { value: Value; label: string }[];
    onChange: (value: Value) => void;
    disabled?: boolean;
    testID: string;
};

// One choice from a short list of options.
export function SegmentedControl<Value extends string>({
    label,
    value,
    options,
    onChange,
    disabled,
    testID,
}: SegmentedControlProps<Value>) {
    const name = useId();

    if (Platform.OS === 'web') {
        // Native radio inputs supply the arrow key and Space behavior.
        return (
            <div
                aria-label={label}
                className={webStyles.group}
                data-testid={testID}
                role='radiogroup'
                style={
                    {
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
                            checked={option.value === value}
                            className={webStyles.input}
                            data-testid={`${testID}-${option.value}`}
                            disabled={disabled}
                            name={name}
                            onChange={() => onChange(option.value)}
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
                const selected = option.value === value;
                return (
                    <Pressable
                        key={option.value}
                        accessibilityRole='radio'
                        accessibilityState={{ checked: selected, disabled: Boolean(disabled) }}
                        disabled={disabled}
                        onPress={() => {
                            if (selected) return;
                            hapticFeedback();
                            onChange(option.value);
                        }}
                        style={({ pressed }) => [
                            styles.segment,
                            selected && styles.selected,
                            pressed && !selected && styles.pressed,
                            disabled && styles.disabled,
                        ]}
                        testID={`${testID}-${option.value}`}
                    >
                        <Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.75}
                            style={[styles.text, selected && styles.selectedText]}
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
