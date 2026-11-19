import { useId, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors } from '../../theme/colors';
import { hapticFeedback } from '../../infra/feedback/haptics';
import webStyles from './segmented-control.module.css';

import type { CSSProperties } from 'react';

type SegmentedControlProps<Value extends string | number> = {
    label: string;
    // `name` is the spoken name of a short label, for example "Monday" for "M".
    options: readonly { value: Value; label: string; name?: string }[];
    selected: readonly Value[];
    // Several options can be on at the same time. The default is one option.
    multiple?: boolean;
    onSelect: (value: Value) => void;
    disabled?: boolean;
    testID: string;
};

const GAP = 4;
const PADDING = 6;

// A row of options with equal widths. When the text of the device is too large for one row,
// the options wrap into equal columns.
export function SegmentedControl<Value extends string | number>({
    label,
    options,
    selected,
    multiple = false,
    onSelect,
    disabled,
    testID,
}: SegmentedControlProps<Value>) {
    const name = useId();
    const { fontScale } = useWindowDimensions();
    const [width, setWidth] = useState(0);
    // The width of the widest label at one text size.
    const [widest, setWidest] = useState({ fontScale, width: 0 });

    if (Platform.OS === 'web') {
        // Native inputs supply the arrow key and Space behavior.
        return (
            <div
                aria-label={label}
                className={webStyles.group}
                data-testid={testID}
                role={multiple ? 'group' : 'radiogroup'}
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
                            checked={selected.includes(option.value)}
                            className={webStyles.input}
                            data-testid={`${testID}-${option.value}`}
                            disabled={disabled}
                            name={name}
                            onChange={() => onSelect(option.value)}
                            type={multiple ? 'checkbox' : 'radio'}
                            value={option.value}
                        />
                        <span className={webStyles.text}>{option.label}</span>
                    </label>
                ))}
            </div>
        );
    }

    const labelWidth = widest.fontScale === fontScale ? widest.width : 0;
    const measured = width > 0 && labelWidth > 0;
    const fit = Math.floor((width + GAP) / (labelWidth + PADDING * 2 + GAP));
    const rows = Math.ceil(options.length / Math.max(1, Math.min(options.length, fit)));
    // The fewest columns for these rows keep the rows almost equal, for example 4 + 3 and not 6 + 1.
    const columns = Math.ceil(options.length / rows);
    const segmentWidth = Math.floor((width - GAP * (columns - 1)) / columns);

    return (
        <View
            accessibilityLabel={label}
            accessibilityRole={multiple ? undefined : 'radiogroup'}
            style={styles.group}
            testID={testID}
        >
            {/* These hidden labels give the width that each label needs. */}
            <View accessibilityElementsHidden importantForAccessibility='no-hide-descendants' style={styles.measure}>
                {options.map((option) => (
                    <Text
                        key={option.value}
                        onLayout={({ nativeEvent }) => {
                            const next = Math.ceil(nativeEvent.layout.width);
                            setWidest((current) =>
                                current.fontScale === fontScale && current.width >= next
                                    ? current
                                    : { fontScale, width: next },
                            );
                        }}
                        style={styles.text}
                    >
                        {option.label}
                    </Text>
                ))}
            </View>
            <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.segments}>
                {options.map((option) => {
                    const on = selected.includes(option.value);
                    return (
                        <Pressable
                            key={option.value}
                            accessibilityLabel={option.name}
                            accessibilityRole={multiple ? 'checkbox' : 'radio'}
                            accessibilityState={{ checked: on, disabled: Boolean(disabled) }}
                            disabled={disabled}
                            onPress={() => {
                                if (on && !multiple) return;
                                hapticFeedback();
                                onSelect(option.value);
                            }}
                            style={({ pressed }) => [
                                styles.segment,
                                measured ? { width: segmentWidth } : styles.unmeasured,
                                on && styles.selected,
                                pressed && !on && styles.pressed,
                                disabled && styles.disabled,
                            ]}
                            testID={`${testID}-${option.value}`}
                        >
                            <Text numberOfLines={1} style={[styles.text, on && styles.selectedText]}>
                                {option.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    group: {
        padding: 4,
        backgroundColor: colors.input,
        borderWidth: 2,
        borderColor: colors.border,
        borderRadius: 10,
    },
    measure: { position: 'absolute', flexDirection: 'row', opacity: 0 },
    segments: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
    segment: {
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        paddingHorizontal: PADDING,
        borderRadius: 6,
    },
    // Before the first layout, the segments share one row.
    unmeasured: { flex: 1 },
    selected: { backgroundColor: colors.primary },
    pressed: { backgroundColor: colors.surface },
    disabled: { opacity: 0.65 },
    text: { color: colors.muted, fontSize: 15, fontWeight: '600' },
    selectedText: { color: colors.onPrimary },
});
