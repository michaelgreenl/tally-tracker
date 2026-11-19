import { Link, Redirect, useIsFocused, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useNetworkState } from 'expo-network';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { CounterCard } from '../components/counters/counter-card';
import { CounterForm } from '../components/counters/counter-form';
import { CounterValueDialog } from '../components/counters/counter-value-dialog';
import { CounterList } from '../components/counters/counter-list';
import { CounterMembersDialog } from '../components/counters/counter-members-dialog';
import { CounterReminderDialog } from '../components/counters/counter-reminder-dialog';
import { Dialog } from '../components/shared/dialog';
import { Snackbar } from '../components/shared/snackbar';
import { SyncIndicator } from '../components/counters/sync-indicator';
import { TallyBrand } from '../components/shared/tally-brand';
import { ToolbarButton } from '../components/shared/toolbar-button';
import { useCounters } from '../contexts/counter-context';
import { GUEST_COUNTER_CAP, GUEST_COUNTER_LIMIT_MESSAGE, orderCounters } from '../utils/counter-rules';
import { useSession } from '../contexts/session-context';

import type { ClientCounter } from '@tally/core/client';

export default function HomeScreen() {
    const router = useRouter();
    const focused = useIsFocused();
    const network = useNetworkState();
    const session = useSession();
    const counterState = useCounters();
    const insets = useSafeAreaInsets();
    const [formOpen, setFormOpen] = useState(false);
    const [counterToEdit, setCounterToEdit] = useState<ClientCounter | null>(null);
    const [membersDialog, setMembersDialog] = useState<{ counterId: string; openedAt: number } | null>(null);
    const [valueToEdit, setValueToEdit] = useState<{ counter: ClientCounter; field: 'count' | 'increment' } | null>(
        null,
    );
    const [counterToRemind, setCounterToRemind] = useState<ClientCounter | null>(null);
    const [guestLimitOpen, setGuestLimitOpen] = useState(false);
    const [notice, setNotice] = useState('');
    const [reorderDraft, setReorderDraft] = useState<string[] | null>(null);
    const [savingOrder, setSavingOrder] = useState(false);
    const [pulling, setPulling] = useState(false);
    const [counterToRemove, setCounterToRemove] = useState<ClientCounter | null>(null);
    const [removeOpen, setRemoveOpen] = useState(false);
    const [removing, setRemoving] = useState(false);
    const ownsCounterToRemove = counterToRemove?.userId === session.user?.id;
    const reordering = reorderDraft !== null;

    if (session.user && !session.user.username) return <Redirect href='/register' />;

    function openCreateForm() {
        if (!session.isAuthenticated && counterState.eligibleCount >= GUEST_COUNTER_CAP) {
            setGuestLimitOpen(true);
            return;
        }

        setCounterToEdit(null);
        setFormOpen(true);
    }

    function closeForm() {
        setFormOpen(false);
    }

    async function reorderCounters(ids: string[]) {
        if (reordering) {
            setReorderDraft((draft) => (draft ? ids : null));
            return;
        }
        const result = await counterState.reorderCounters(ids);
        if (!result.success) setNotice(result.message);
    }

    async function finishReordering() {
        if (!reorderDraft || savingOrder) return;
        setSavingOrder(true);
        const result = await counterState.reorderCounters(reorderDraft);
        setSavingOrder(false);
        if (result.success) setReorderDraft(null);
        else setNotice(result.message);
    }

    async function incrementCounter(id: string, amount: number) {
        const result = await counterState.incrementCounter(id, amount);
        if (!result.success) setNotice(result.message);
    }

    async function removeCounter(counter: ClientCounter) {
        if (removing) return;
        setRemoving(true);
        const result = await counterState.deleteCounter(counter);
        setRemoving(false);
        setRemoveOpen(false);
        if (!result.success) setNotice(result.message);
    }

    return (
        <>
            <Head>
                <title>Tally</title>
            </Head>
            <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
                <View style={styles.header}>
                    <View style={styles.brandRow}>
                        {reordering ? (
                            <ToolbarButton
                                label='Cancel'
                                role='cancel'
                                disabled={savingOrder}
                                onPress={() => setReorderDraft(null)}
                                testID='counter-reorder-cancel'
                            />
                        ) : (
                            <TallyBrand style={styles.brand} />
                        )}
                    </View>
                    {reordering ? (
                        <ToolbarButton
                            label='Done'
                            disabled={savingOrder}
                            onPress={() => void finishReordering()}
                            testID='counter-reorder-done'
                        />
                    ) : session.isAuthenticated ? (
                        <View style={styles.headerActions}>
                            <SyncIndicator
                                status={
                                    counterState.loading || counterState.refreshing || pulling
                                        ? 'syncing'
                                        : counterState.syncError
                                          ? network.isConnected === false
                                              ? 'offline'
                                              : 'error'
                                          : 'synced'
                                }
                            />
                            <Link href='/settings' asChild>
                                <Pressable
                                    accessibilityLabel='Settings'
                                    accessibilityRole='link'
                                    style={styles.settingsButton}
                                    testID='home-settings-link'
                                >
                                    <Svg
                                        aria-hidden
                                        width={24}
                                        height={24}
                                        viewBox='0 0 24 24'
                                        fill='none'
                                        stroke={colors.text}
                                        strokeWidth={2}
                                        strokeLinecap='round'
                                        strokeLinejoin='round'
                                    >
                                        <Path d='M10 2h4l.5 3.5 1.5.9 3.3-1.3 2 3.5-2.8 2.2v2.4l2.8 2.2-2 3.5-3.3-1.3-1.5.9L14 22h-4l-.5-3.5-1.5-.9-3.3 1.3-2-3.5 2.8-2.2v-2.4L2.7 8.6l2-3.5L8 6.4l1.5-.9Z' />
                                        <Circle cx={12} cy={12} r={3} />
                                    </Svg>
                                </Pressable>
                            </Link>
                        </View>
                    ) : (
                        <Link href='/login' asChild>
                            <Pressable accessibilityRole='link' style={styles.headerAction} testID='home-login'>
                                <Text style={styles.headerActionText}>Login</Text>
                            </Pressable>
                        </Link>
                    )}
                </View>

                <CounterList
                    counters={reorderDraft ? orderCounters(counterState.counters, reorderDraft) : counterState.counters}
                    reordering={reordering}
                    refreshing={counterState.refreshing}
                    onRefresh={session.isAuthenticated ? counterState.refreshCounters : undefined}
                    onPullChange={setPulling}
                    onReorder={(ids) => void reorderCounters(ids)}
                    emptyState={
                        counterState.loading && !counterState.refreshing ? (
                            <ActivityIndicator color={colors.link} size='large' style={styles.loader} />
                        ) : (
                            <View style={styles.emptyState}>
                                <Text style={styles.emptyTitle}>No counters yet</Text>
                            </View>
                        )
                    }
                    renderItem={(counter) => (
                        <CounterCard
                            key={counter.id}
                            counter={counter}
                            onDelete={(item) => {
                                if (item.type === 'SHARED') {
                                    setCounterToRemove(item);
                                    setRemoveOpen(true);
                                } else void removeCounter(item);
                            }}
                            onReset={(item) => void incrementCounter(item.id, -item.count)}
                            onEdit={(item) => {
                                setCounterToEdit(item);
                                setFormOpen(true);
                            }}
                            onEditIncrement={(counter) => setValueToEdit({ counter, field: 'increment' })}
                            onEditCount={(counter) => setValueToEdit({ counter, field: 'count' })}
                            onMembers={(counter) => setMembersDialog({ counterId: counter.id, openedAt: Date.now() })}
                            onRemind={setCounterToRemind}
                            onIncrement={(id, amount) => void incrementCounter(id, amount)}
                            onNotice={setNotice}
                            canReorder={counterState.counters.length > 1}
                            reordering={reordering}
                            onReorder={() => {
                                if (counterState.counters.length > 1)
                                    setReorderDraft(counterState.counters.map((item) => item.id));
                            }}
                        />
                    )}
                />

                {!reordering && (
                    <View pointerEvents='box-none' style={[styles.bottomActions, { bottom: insets.bottom }]}>
                        <Pressable
                            accessibilityLabel='Add counter'
                            accessibilityRole='button'
                            onPress={openCreateForm}
                            style={({ pressed }) => [styles.addButton, pressed && styles.addButtonPressed]}
                            testID='add-counter-button'
                        >
                            <Svg aria-hidden width={24} height={24} viewBox='0 0 24 24' fill='none'>
                                <Path
                                    d='M12 5v14M5 12h14'
                                    stroke={colors.onPrimary}
                                    strokeWidth={2}
                                    strokeLinecap='round'
                                />
                            </Svg>
                        </Pressable>
                    </View>
                )}

                <CounterForm
                    visible={formOpen}
                    counter={counterToEdit || undefined}
                    onCancel={closeForm}
                    onDone={closeForm}
                />

                {valueToEdit && <CounterValueDialog {...valueToEdit} onClose={() => setValueToEdit(null)} />}

                {counterToRemind && (
                    <CounterReminderDialog counter={counterToRemind} onClose={() => setCounterToRemind(null)} />
                )}

                <CounterMembersDialog
                    counter={counterState.counters.find((counter) => counter.id === membersDialog?.counterId)}
                    openedAt={membersDialog?.openedAt ?? 0}
                    onClose={() => setMembersDialog(null)}
                />

                <Dialog
                    visible={removeOpen}
                    onRequestClose={() => {
                        if (!removing) setRemoveOpen(false);
                    }}
                    testID='counter-remove-confirm'
                    title={ownsCounterToRemove ? 'Delete for everyone?' : 'Leave counter?'}
                    description={
                        ownsCounterToRemove
                            ? `“${counterToRemove?.title}” will be deleted for everyone. Its share link will stop working.`
                            : `“${counterToRemove?.title}” will leave your list. Others will keep their access.`
                    }
                >
                    <View style={styles.modalActions}>
                        <Pressable
                            accessibilityRole='button'
                            disabled={removing}
                            onPress={() => setRemoveOpen(false)}
                            style={styles.modalSecondary}
                            testID='counter-remove-cancel'
                        >
                            <Text style={styles.modalSecondaryText}>Cancel</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole='button'
                            disabled={removing}
                            onPress={() => counterToRemove && void removeCounter(counterToRemove)}
                            style={[styles.modalPrimary, styles.modalDestructive, removing && styles.disabled]}
                            testID='counter-remove-submit'
                        >
                            <Text style={styles.modalPrimaryText}>
                                {removing ? 'Removing…' : ownsCounterToRemove ? 'Delete' : 'Leave'}
                            </Text>
                        </Pressable>
                    </View>
                </Dialog>

                <Dialog
                    onRequestClose={() => setGuestLimitOpen(false)}
                    visible={guestLimitOpen}
                    testID='guest-limit-modal'
                    title={GUEST_COUNTER_LIMIT_MESSAGE}
                    description={`Guest sessions can create up to ${GUEST_COUNTER_CAP} counters, sign in or sign up to create more.`}
                    descriptionGap={8}
                >
                    <View style={styles.modalActions}>
                        <Pressable
                            accessibilityRole='button'
                            onPress={() => setGuestLimitOpen(false)}
                            style={styles.modalSecondary}
                        >
                            <Text style={styles.modalSecondaryText}>Close</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole='button'
                            onPress={() => {
                                setGuestLimitOpen(false);
                                router.push('/login');
                            }}
                            style={styles.modalPrimary}
                            testID='guest-limit-modal-sign-in'
                        >
                            <Text style={styles.modalPrimaryText}>Sign in</Text>
                        </Pressable>
                    </View>
                </Dialog>

                <Dialog
                    onRequestClose={session.dismissVerificationPrompt}
                    visible={session.verificationPrompt && focused}
                    testID='verify-email-modal'
                    title='Verify your email'
                    description='You need a verified email to join shared counters.'
                >
                    <View style={styles.modalActions}>
                        <Pressable
                            accessibilityRole='button'
                            onPress={session.dismissVerificationPrompt}
                            style={styles.modalSecondary}
                            testID='verify-email-modal-skip'
                        >
                            <Text style={styles.modalSecondaryText}>Skip for now</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole='button'
                            onPress={() => {
                                session.dismissVerificationPrompt();
                                router.push({
                                    pathname: '/verify-email',
                                    params: { email: session.user?.email, returnTo: '/home' },
                                });
                            }}
                            style={styles.modalPrimary}
                            testID='verify-email-modal-verify'
                        >
                            <Text style={styles.modalPrimaryText}>Verify</Text>
                        </Pressable>
                    </View>
                </Dialog>
                <Snackbar message={notice} onDismiss={() => setNotice('')} />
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
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        paddingHorizontal: 20,
        paddingVertical: 16,
        backgroundColor: colors.background,
    },
    brandRow: {
        flex: 1,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 10,
    },
    brand: {
        fontFamily: fonts.display,
        fontSize: 24,
    },
    headerAction: {
        minWidth: 56,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    settingsButton: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 22,
    },
    headerActionText: {
        color: colors.onPrimary,
        fontSize: 14,
        fontWeight: '700',
    },
    bottomActions: {
        position: 'absolute',
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
        alignItems: 'flex-end',
        padding: 20,
    },
    addButton: {
        width: 52,
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primary,
        borderRadius: 26,
    },
    addButtonPressed: {
        backgroundColor: colors.primaryPressed,
    },
    loader: {
        marginTop: 40,
    },
    emptyState: {
        alignItems: 'center',
        padding: 36,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.divider,
        borderRadius: 14,
    },
    emptyTitle: {
        color: colors.muted,
        fontFamily: fonts.display,
        fontSize: 18,
        fontWeight: '500',
    },
    modalActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        gap: 12,
        marginTop: 4,
    },
    modalSecondary: {
        minHeight: 46,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 9,
    },
    modalSecondaryText: {
        color: colors.text,
        fontWeight: '700',
    },
    modalPrimary: {
        minHeight: 46,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        backgroundColor: colors.primary,
        borderRadius: 9,
    },
    modalPrimaryText: {
        color: colors.onPrimary,
        fontWeight: '700',
    },
    modalDestructive: { backgroundColor: colors.dangerButton },
    disabled: { opacity: 0.65 },
});
