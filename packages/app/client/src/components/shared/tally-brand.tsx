import { StyleSheet, View } from 'react-native';

import { Text } from './text';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';
import { TallyLogo } from './tally-logo';

import type { TextProps } from 'react-native';

export function TallyBrand({ style, children = 'Tally' }: Pick<TextProps, 'style' | 'children'>) {
    const { fontSize = 34 } = StyleSheet.flatten(style) ?? {};

    return (
        <View style={[styles.brand, { gap: (fontSize * 8) / 34 }]} testID='tally-brand'>
            <TallyLogo color={colors.text} size={fontSize} />
            <Text
                accessibilityRole='header'
                aria-level={1}
                allowFontScaling={false}
                style={[styles.title, { fontSize }, style]}
                testID='tally-title'
            >
                {children}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    brand: {
        flexDirection: 'row',
        alignItems: 'baseline',
    },
    title: {
        color: colors.text,
        fontFamily: fonts.display,
        fontWeight: '700',
    },
});
