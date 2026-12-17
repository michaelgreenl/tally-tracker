import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from './text';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';
import { hapticFeedback } from '../../infra/feedback/haptics';

export type ToolbarButtonProps = {
    label: string;
    icon?: 'close' | 'check' | 'edit' | 'sign';
    role?: 'cancel' | 'destructive';
    disabled?: boolean;
    onPress: () => void;
    testID: string;
};

const ICONS = {
    close: 'M6 6l12 12M6 18L18 6',
    check: 'M5 12l4 4L19 6',
    edit: 'M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4',
    sign: 'M12 4v10M7 9h10M7 19h10',
};

export function ToolbarButton({ label, icon, role, disabled, onPress, testID }: ToolbarButtonProps) {
    return (
        <Pressable
            accessibilityRole='button'
            accessibilityLabel={label}
            disabled={disabled}
            onPress={() => {
                hapticFeedback();
                onPress();
            }}
            style={({ pressed }) => [
                styles.button,
                role === 'cancel' && styles.cancel,
                role === 'destructive' && styles.destructive,
                icon && styles.iconButton,
                (pressed || disabled) && styles.dimmed,
            ]}
            testID={testID}
        >
            {icon ? (
                <View style={[styles.circle, icon !== 'check' && styles.cancel]}>
                    <Svg aria-hidden width={22} height={22} viewBox='0 0 24 24' fill='none'>
                        <Path
                            d={ICONS[icon]}
                            stroke={colors.text}
                            strokeWidth={2.3}
                            strokeLinecap='round'
                            strokeLinejoin='round'
                        />
                    </Svg>
                </View>
            ) : (
                <Text style={styles.label}>{label}</Text>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        minWidth: 48,
        minHeight: 48,
        paddingHorizontal: 13,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primary,
    },
    iconButton: { paddingHorizontal: 0, backgroundColor: 'transparent' },
    circle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primary,
    },
    cancel: { backgroundColor: colors.input },
    destructive: { backgroundColor: colors.dangerButton },
    dimmed: { opacity: 0.5 },
    label: { color: colors.onPrimary, fontFamily: fonts.display, fontSize: 17, fontWeight: '600' },
});
