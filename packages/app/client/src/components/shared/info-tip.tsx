import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '../../theme/colors';
import { MAX_FONT_SCALE } from '../../theme/fonts';

export type InfoTipProps = { label: string; text: string; testID: string };

// An information icon that shows a short explanation.
export function InfoTip({ label, text, testID }: InfoTipProps) {
    const [open, setOpen] = useState(false);
    const web = Platform.OS === 'web';

    return (
        <View style={styles.anchor}>
            <Pressable
                accessibilityRole='button'
                // The label includes the explanation, so a screen reader does not need the bubble.
                accessibilityLabel={`${label}. ${text}`}
                hitSlop={12}
                // The web opens the bubble on hover and on focus. A touch screen opens and closes it with a tap.
                onPress={() => setOpen((current) => web || !current)}
                onFocus={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                onHoverIn={() => setOpen(true)}
                onHoverOut={() => setOpen(false)}
                style={styles.button}
                testID={testID}
            >
                <Svg aria-hidden width={18} height={18} viewBox='0 0 24 24' fill='none'>
                    <Circle cx={12} cy={12} r={9} stroke={colors.muted} strokeWidth={2} />
                    <Path d='M12 11v5M12 7.5v.5' stroke={colors.muted} strokeWidth={2} strokeLinecap='round' />
                </Svg>
            </Pressable>
            {open && (
                <View role='tooltip' style={styles.tip} testID={`${testID}-tip`}>
                    <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.text}>
                        {text}
                    </Text>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    anchor: { zIndex: 1 },
    button: { borderRadius: 9 },
    tip: {
        position: 'absolute',
        top: 26,
        left: -8,
        width: 250,
        paddingVertical: 10,
        paddingHorizontal: 12,
        backgroundColor: colors.infoSurface,
        borderWidth: 1,
        borderColor: colors.divider,
        borderRadius: 8,
        boxShadow: '0 6px 24px #0006',
    },
    text: { color: colors.text, fontSize: 14, lineHeight: 20 },
});
