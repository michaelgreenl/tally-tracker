import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './text';
import { hapticFeedback } from '../../infra/feedback/haptics';
import { colors } from '../../theme/colors';

type ToggleRowProps<Value extends string | number> = {
    // `name` is the spoken name of a short label, for example "Monday" for "M".
    options: readonly { value: Value; label: string; name?: string }[];
    selected: readonly Value[];
    onToggle: (value: Value) => void;
    disabled?: boolean;
    testID: string;
};

// Some choices from a short row of options. Each option is on or off.
export function ToggleRow<Value extends string | number>({
    options,
    selected,
    onToggle,
    disabled,
    testID,
}: ToggleRowProps<Value>) {
    return (
        <View style={styles.row} testID={testID}>
            {options.map((option) => {
                const on = selected.includes(option.value);
                return (
                    <Pressable
                        key={option.value}
                        accessibilityLabel={option.name}
                        accessibilityRole='button'
                        accessibilityState={{ selected: on, disabled: Boolean(disabled) }}
                        disabled={disabled}
                        onPress={() => {
                            hapticFeedback();
                            onToggle(option.value);
                        }}
                        style={({ pressed }) => [
                            styles.option,
                            on && styles.on,
                            pressed && styles.pressed,
                            disabled && styles.disabled,
                        ]}
                        testID={`${testID}-${option.value}`}
                    >
                        {/* The size of the text in the system option rows. */}
                        <Text allowFontScaling={false} style={styles.text}>
                            {option.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

// The row has the size and the colors of the system option rows, so the two look the same.
const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        height: 49,
        paddingVertical: 2.33,
        backgroundColor: colors.systemFill,
        borderRadius: 24.5,
    },
    option: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: 2.33,
        borderRadius: 22.17,
    },
    on: { backgroundColor: '#6e7078' },
    pressed: { opacity: 0.7 },
    disabled: { opacity: 0.65 },
    text: { color: colors.onPrimary, fontSize: 18, fontWeight: '500' },
});
