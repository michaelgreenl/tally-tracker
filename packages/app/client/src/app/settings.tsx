import { Link, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '../components/shared/text';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { BackButton } from '../components/shared/back-button';
import { Dialog } from '../components/shared/dialog';
import { Checkbox } from '../components/shared/checkbox';
import { SignInMethods } from '../components/settings/sign-in-methods';
import { Chevron, SettingsAction } from '../components/settings/settings-action';
import { useSession } from '../contexts/session-context';
import { hapticsEnabled, setHapticsEnabled } from '../infra/feedback/haptics';

import type { PropsWithChildren } from 'react';

function Section({ title, children }: PropsWithChildren<{ title: string }>) {
    return (
        <View style={styles.section}>
            <Text accessibilityRole='header' aria-level={2} style={styles.sectionTitle}>
                {title}
            </Text>
            <View style={styles.card}>{children}</View>
        </View>
    );
}

function Row({ label, value, testID }: { label: string; value: string; testID?: string }) {
    return (
        <View style={styles.row} testID={testID}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Text style={styles.rowValue}>{value}</Text>
        </View>
    );
}

export default function SettingsScreen() {
    const router = useRouter();
    const session = useSession();
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [deleteError, setDeleteError] = useState('');
    const [logoutOpen, setLogoutOpen] = useState(false);
    const [logoutAllDevices, setLogoutAllDevices] = useState(false);
    const [methodsBusy, setMethodsBusy] = useState(false);
    const [haptics, setHaptics] = useState(hapticsEnabled);

    async function deleteAccount() {
        setDeleteLoading(true);
        setDeleteError('');
        const result = await session.deleteAccount();

        if (!result.success) {
            setDeleteError(result.message);
            setDeleteLoading(false);
            return;
        }

        setDeleteOpen(false);
        setDeleteLoading(false);
    }

    return (
        <>
            <Head>
                <title>Tally | Settings</title>
            </Head>
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <BackButton
                        onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
                        testID='settings-back'
                    />
                    <Text accessibilityRole='header' aria-level={1} style={styles.headerTitle}>
                        Settings
                    </Text>
                    <View style={styles.headerSpacer} />
                </View>

                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <View style={styles.content}>
                        <Section title='Account'>
                            {session.isAuthenticated ? (
                                <>
                                    <Row
                                        label='Username'
                                        value={session.user?.username || 'Not set'}
                                        testID='settings-username'
                                    />
                                    {session.user?.emailVerified ? (
                                        <Row label='Email' value={session.user.email} />
                                    ) : (
                                        <Link
                                            href={{
                                                pathname: '/verify-email',
                                                params: { email: session.user?.email, returnTo: '/settings' },
                                            }}
                                            asChild
                                        >
                                            <Pressable accessibilityRole='link' testID='settings-verify-email'>
                                                {({ pressed }) => (
                                                    <View style={[styles.detailRow, pressed && styles.rowPressed]}>
                                                        <View style={styles.detailCopy}>
                                                            <View style={styles.labelRow}>
                                                                <Text style={styles.rowLabel}>Email</Text>
                                                                <View style={styles.badge}>
                                                                    <Text style={styles.badgeText}>Not verified</Text>
                                                                </View>
                                                            </View>
                                                            <Text style={styles.guestCopy}>{session.user?.email}</Text>
                                                        </View>
                                                        <Chevron />
                                                    </View>
                                                )}
                                            </Pressable>
                                        </Link>
                                    )}
                                    <Row label='Tier' value={session.isPremium ? 'Premium' : 'Basic'} />
                                    <SignInMethods
                                        key={session.sessionId}
                                        disabled={methodsBusy || deleteLoading || logoutOpen || deleteOpen}
                                        onBusyChange={setMethodsBusy}
                                    />
                                    <SettingsAction
                                        label='Logout'
                                        disabled={methodsBusy}
                                        onPress={() => {
                                            setLogoutAllDevices(false);
                                            setLogoutOpen(true);
                                        }}
                                        testID='settings-logout'
                                    />
                                </>
                            ) : (
                                <>
                                    <View style={styles.guestRow}>
                                        <Text style={styles.guestTitle}>Guest mode</Text>
                                        <Text style={styles.guestCopy}>
                                            Sign in to sync counters, view account status, and manage account options.
                                        </Text>
                                    </View>
                                    <View style={styles.accountActions}>
                                        <Link href='/login' asChild>
                                            <Pressable accessibilityRole='link' style={styles.primaryButton}>
                                                <Text style={styles.primaryButtonText}>Log in</Text>
                                            </Pressable>
                                        </Link>
                                        <Link href='/register' asChild>
                                            <Pressable accessibilityRole='link' style={styles.secondaryButton}>
                                                <Text style={styles.secondaryButtonText}>Sign up</Text>
                                            </Pressable>
                                        </Link>
                                    </View>
                                </>
                            )}
                            <Link href='/upgrade' asChild>
                                <Pressable accessibilityRole='link' testID='settings-subscription'>
                                    {({ pressed }) => (
                                        <View
                                            style={[
                                                styles.detailRow,
                                                !session.isAuthenticated && styles.lastRow,
                                                pressed && styles.rowPressed,
                                            ]}
                                        >
                                            <View style={styles.detailCopy}>
                                                <Text style={styles.rowLabel}>Manage subscription</Text>
                                                <Text style={styles.guestCopy}>
                                                    {session.isAuthenticated
                                                        ? session.isPremium
                                                            ? 'Premium access is active'
                                                            : 'No paid subscription'
                                                        : 'Sign in to view subscription status'}
                                                </Text>
                                            </View>
                                            <Chevron />
                                        </View>
                                    )}
                                </Pressable>
                            </Link>
                            {session.isAuthenticated && (
                                <SettingsAction
                                    label='Delete account'
                                    tone='danger'
                                    last
                                    disabled={methodsBusy}
                                    onPress={() => {
                                        setDeleteError('');
                                        setDeleteOpen(true);
                                    }}
                                    testID='settings-delete-account'
                                />
                            )}
                        </Section>

                        {Platform.OS !== 'web' && (
                            <Section title='Preferences'>
                                <View style={[styles.row, styles.lastRow]}>
                                    <Text aria-hidden style={[styles.rowLabel, { flexShrink: 1 }]}>
                                        Haptic feedback
                                    </Text>
                                    <Switch
                                        accessibilityLabel='Haptic feedback'
                                        style={{ alignSelf: 'center' }}
                                        onValueChange={(value) => {
                                            setHaptics(value);
                                            setHapticsEnabled(value);
                                        }}
                                        testID='settings-haptics'
                                        trackColor={{ true: colors.primary }}
                                        value={haptics}
                                    />
                                </View>
                            </Section>
                        )}

                        <Section title='Legal'>
                            <Link href='/legal/privacy' asChild>
                                <SettingsAction accessibilityRole='link' label='Privacy Policy' />
                            </Link>
                            <Link href='/legal/terms' asChild>
                                <SettingsAction accessibilityRole='link' label='Terms of Service' />
                            </Link>
                            <Link href='/legal/support' asChild>
                                <SettingsAction accessibilityRole='link' label='Support/Contact' last />
                            </Link>
                        </Section>
                    </View>
                </ScrollView>

                <Dialog
                    visible={logoutOpen}
                    onRequestClose={() => setLogoutOpen(false)}
                    testID='logout-confirm'
                    title='Log out?'
                    description='You’ll need to log in again to access your account.'
                    contentGap={8}
                >
                    <View style={styles.logoutFooter}>
                        <View style={styles.logoutOption}>
                            <Checkbox
                                label='Log out all devices'
                                value={logoutAllDevices}
                                onValueChange={setLogoutAllDevices}
                                testID='logout-all-devices'
                            />
                            <Text
                                onPress={() => setLogoutAllDevices((value) => !value)}
                                style={styles.logoutOptionLabel}
                            >
                                Log out all devices
                            </Text>
                        </View>
                        <View style={[styles.modalActions, styles.logoutActions]}>
                            <Pressable
                                accessibilityRole='button'
                                onPress={() => setLogoutOpen(false)}
                                style={styles.secondaryButton}
                                testID='logout-cancel'
                            >
                                <Text style={styles.secondaryButtonText}>Cancel</Text>
                            </Pressable>
                            <Pressable
                                accessibilityRole='button'
                                onPress={() => {
                                    setLogoutOpen(false);
                                    void session.logout(logoutAllDevices);
                                }}
                                style={styles.primaryButton}
                                testID='logout-confirm-submit'
                            >
                                <Text style={styles.primaryButtonText}>Log out</Text>
                            </Pressable>
                        </View>
                    </View>
                </Dialog>

                <Dialog
                    onRequestClose={() => {
                        if (!deleteLoading) setDeleteOpen(false);
                    }}
                    visible={deleteOpen}
                    testID='delete-account-confirm'
                    title='Delete account?'
                    description='This permanently deletes your account and server-side account data. This action cannot be undone. Deleting your account does not cancel store subscriptions.'
                >
                    {Boolean(deleteError) && (
                        <Text accessibilityLiveRegion='polite' accessibilityRole='alert' style={styles.deleteError}>
                            {deleteError}
                        </Text>
                    )}
                    <View style={styles.modalActions}>
                        <Pressable
                            accessibilityRole='button'
                            disabled={deleteLoading}
                            onPress={() => setDeleteOpen(false)}
                            style={styles.secondaryButton}
                        >
                            <Text style={styles.secondaryButtonText}>Cancel</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole='button'
                            disabled={deleteLoading}
                            onPress={() => void deleteAccount()}
                            style={[styles.deleteButton, deleteLoading && styles.disabled]}
                            testID='delete-account-confirm-submit'
                        >
                            <Text style={styles.deleteButtonText}>
                                {deleteLoading ? 'Deleting…' : 'Delete account'}
                            </Text>
                        </Pressable>
                    </View>
                </Dialog>
            </SafeAreaView>
        </>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: colors.background,
    },
    header: {
        minHeight: 62,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: 20,
        paddingRight: 12,
        backgroundColor: colors.background,
    },
    headerSpacer: {
        width: 18,
    },
    headerTitle: {
        color: colors.onPrimary,
        fontFamily: fonts.display,
        fontSize: 20,
        fontWeight: '800',
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 42,
    },
    content: {
        width: '100%',
        maxWidth: 680,
        alignSelf: 'center',
        gap: 22,
    },
    section: {
        gap: 8,
    },
    sectionTitle: {
        color: colors.text,
        fontSize: 15,
        fontWeight: '800',
    },
    card: {
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.divider,
        borderRadius: 12,
    },
    row: {
        minHeight: 58,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: colors.divider,
    },
    rowLabel: {
        color: colors.text,
        fontSize: 15,
        fontWeight: '700',
    },
    rowValue: {
        flexShrink: 1,
        color: colors.muted,
        fontSize: 14,
        textAlign: 'right',
    },
    rowPressed: {
        backgroundColor: colors.input,
    },
    lastRow: {
        borderBottomWidth: 0,
    },
    guestRow: {
        gap: 5,
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: colors.divider,
    },
    guestTitle: {
        color: colors.text,
        fontSize: 16,
        fontWeight: '700',
    },
    guestCopy: {
        color: colors.muted,
        fontSize: 14,
        lineHeight: 20,
    },
    accountActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        padding: 16,
    },
    primaryButton: {
        minHeight: 46,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
        backgroundColor: colors.primary,
        borderRadius: 9,
    },
    primaryButtonText: {
        color: colors.onPrimary,
        fontWeight: '700',
    },
    secondaryButton: {
        minHeight: 46,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 9,
    },
    secondaryButtonText: {
        color: colors.text,
        fontWeight: '700',
    },
    detailRow: {
        minHeight: 72,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: colors.divider,
    },
    detailCopy: {
        flex: 1,
        gap: 4,
    },
    labelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    badge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        backgroundColor: colors.warningSurface,
        borderRadius: 999,
    },
    badgeText: {
        color: colors.warning,
        fontSize: 12,
        fontWeight: '700',
    },
    deleteError: {
        color: colors.danger,
        fontSize: 14,
    },
    modalActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        gap: 12,
    },
    logoutFooter: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        rowGap: 8,
    },
    logoutActions: {
        flexGrow: 1,
    },
    logoutOption: {
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 1,
        marginRight: 24,
        gap: 10,
    },
    logoutOptionLabel: {
        color: colors.text,
        fontSize: 14,
        flexShrink: 1,
        paddingVertical: 12,
    },
    deleteButton: {
        minHeight: 46,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 18,
        backgroundColor: colors.dangerButton,
        borderRadius: 9,
    },
    deleteButtonText: {
        color: colors.onPrimary,
        fontWeight: '700',
    },
    disabled: {
        opacity: 0.65,
    },
});
