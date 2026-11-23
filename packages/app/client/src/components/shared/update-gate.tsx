import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Text } from './text';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';
import { useRequiredUpdate } from '../../hooks/use-required-update';
import { TallyLogo } from './tally-logo';

import type { PropsWithChildren } from 'react';

// Shows the update screen in place of the app when the server no longer supports this app version.
// The screen has no way out other than the update, so nothing behind it can sync old data.
export function UpdateGate({ children }: PropsWithChildren) {
    const storeUrl = useRequiredUpdate();
    if (!storeUrl) return children;

    return (
        <View style={styles.screen} testID='update-screen'>
            <TallyLogo color={colors.text} size={56} />
            <Text accessibilityRole='header' style={styles.title}>
                Update Tally
            </Text>
            <Text style={styles.body}>This version no longer syncs your counters. Update to keep counting.</Text>
            <Pressable
                accessibilityRole='button'
                onPress={() => void Linking.openURL(storeUrl)}
                style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
                testID='update-button'
            >
                <Text style={styles.buttonText}>Update</Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        padding: 32,
        backgroundColor: colors.background,
    },
    title: {
        marginTop: 10,
        color: colors.text,
        fontFamily: fonts.display,
        fontSize: 26,
        fontWeight: '800',
        textAlign: 'center',
    },
    body: {
        maxWidth: 320,
        color: colors.muted,
        fontSize: 16,
        lineHeight: 23,
        textAlign: 'center',
    },
    button: {
        alignSelf: 'stretch',
        minHeight: 50,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 14,
        backgroundColor: colors.primary,
        borderRadius: 10,
    },
    buttonPressed: {
        backgroundColor: colors.primaryPressed,
    },
    buttonText: {
        color: colors.onPrimary,
        fontFamily: fonts.display,
        fontSize: 16,
        fontWeight: '700',
    },
});
