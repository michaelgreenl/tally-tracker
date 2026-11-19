import * as Clipboard from 'expo-clipboard';
import { createURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Animated, {
    Easing,
    FadeIn,
    FadeOut,
    LayoutAnimationConfig,
    LinearTransition,
    ReduceMotion,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';
import { REQUEST_FAILED_MESSAGE } from '../../infra/http/api';
import { hapticFeedback } from '../../infra/feedback/haptics';
import { useCounters } from '../../contexts/counter-context';
import { useSession } from '../../contexts/session-context';
import { counterProgress } from '../../utils/counter-progress';
import { CounterMenu } from './counter-menu';
import { CounterStepper } from './counter-stepper';

import type { ClientCounter } from '@tally/core/client';

type CounterCardProps = {
    counter: ClientCounter;
    onDelete: (counter: ClientCounter) => void;
    onReset: (counter: ClientCounter) => void;
    onEdit: (counter: ClientCounter) => void;
    onEditIncrement: (counter: ClientCounter) => void;
    onEditCount: (counter: ClientCounter) => void;
    onMembers: (counter: ClientCounter) => void;
    onRemind: (counter: ClientCounter) => void;
    onIncrement: (counterId: string, amount: number) => void;
    onNotice: (message: string) => void;
    canReorder: boolean;
    reordering: boolean;
    onReorder: () => void;
};

export function CounterCard({
    counter,
    onDelete,
    onReset,
    onEdit,
    onEditIncrement,
    onEditCount,
    onMembers,
    onRemind,
    onIncrement,
    onNotice,
    canReorder,
    reordering,
    onReorder,
}: CounterCardProps) {
    const { isPremium, user } = useSession();
    const router = useRouter();
    const { shareCounter, failedCounterIds, onlineUserIds, remindersSupported } = useCounters();
    const [sharing, setSharing] = useState(false);
    const increment = counter.increment ?? 1;
    const progress = counterProgress(counter);
    // The left footer side takes the width of the increment button. Equal sides center the progress line.
    const [sideWidth, setSideWidth] = useState(48);
    const alreadyShared = Boolean(counter.inviteCode && counter.shares?.some((share) => share.status === 'ACCEPTED'));
    const canShare = isPremium || alreadyShared;
    const otherMemberOnline = [
        counter.userId,
        ...(counter.shares ?? []).filter((share) => share.status === 'ACCEPTED').map((share) => share.userId),
    ].some((id) => id !== user?.id && onlineUserIds.has(id));

    async function share() {
        if (sharing) return;
        if (!canShare) {
            router.push('/upgrade');
            return;
        }
        if (!alreadyShared && !user?.emailVerified) {
            router.push({ pathname: '/verify-email', params: { email: user?.email, returnTo: '/home' } });
            return;
        }
        setSharing(true);
        onNotice('');
        try {
            const result = await shareCounter(counter.id);
            if (!result.success) {
                onNotice(result.message);
                return;
            }
            const url = createURL('/join', { queryParams: { code: result.inviteCode } });
            if (Platform.OS === 'web') {
                await Clipboard.setStringAsync(url);
                onNotice('Share link copied');
            } else {
                await Share.share(Platform.OS === 'ios' ? { url } : { message: url });
            }
        } catch {
            onNotice(REQUEST_FAILED_MESSAGE);
        } finally {
            setSharing(false);
        }
    }

    return (
        <LayoutAnimationConfig skipEntering>
            <Animated.View layout={counterLayoutTransition} style={styles.card} testID={`counter-${counter.id}`}>
                <View style={styles.header}>
                    <View style={styles.titleRow}>
                        <Text
                            accessibilityRole='header'
                            aria-level={2}
                            numberOfLines={2}
                            style={styles.title}
                            testID={`counter-${counter.id}-title`}
                        >
                            {counter.title}
                        </Text>
                        {!reordering && Boolean(counter.metric) && (
                            <Animated.Text
                                entering={controlsEntering}
                                exiting={controlsExiting}
                                style={styles.metric}
                                testID={`counter-${counter.id}-metric`}
                            >
                                {counter.metric}
                            </Animated.Text>
                        )}
                    </View>
                    {reordering ? (
                        <Animated.View entering={controlsEntering} exiting={controlsExiting} style={styles.menuButton}>
                            <Svg aria-hidden width={24} height={24} viewBox='0 0 24 24' fill='none'>
                                <Path
                                    d='M5 7h14M5 12h14M5 17h14'
                                    stroke={colors.muted}
                                    strokeWidth={2}
                                    strokeLinecap='round'
                                />
                            </Svg>
                        </Animated.View>
                    ) : (
                        <Animated.View entering={controlsEntering} exiting={controlsExiting}>
                            <CounterMenu
                                counterId={counter.id}
                                title={counter.title}
                                canShare={canShare}
                                isOwner={counter.userId === (user?.id ?? 'guest')}
                                busy={sharing}
                                canReorder={canReorder}
                                canRemind={remindersSupported}
                                onAction={(action) => {
                                    hapticFeedback();
                                    if (action === 'edit') onEdit(counter);
                                    else if (action === 'reset') onReset(counter);
                                    else if (action === 'delete') onDelete(counter);
                                    else if (action === 'reorder') onReorder();
                                    else if (action === 'reminder') onRemind(counter);
                                    else void share();
                                }}
                            >
                                <View style={styles.menuButton}>
                                    <Svg aria-hidden width={24} height={24} viewBox='0 0 24 24' fill={colors.text}>
                                        <Circle cx={5} cy={12} r={2} />
                                        <Circle cx={12} cy={12} r={2} />
                                        <Circle cx={19} cy={12} r={2} />
                                    </Svg>
                                </View>
                            </CounterMenu>
                        </Animated.View>
                    )}
                </View>

                {!reordering && (
                    <Animated.View entering={controlsEntering} exiting={controlsExiting} style={styles.controls}>
                        <CounterStepper
                            value={counter.count}
                            increment={increment}
                            label={counter.title}
                            testID={`counter-${counter.id}`}
                            onIncrement={(amount) => onIncrement(counter.id, amount)}
                            onEditValue={() => onEditCount(counter)}
                        />

                        <View style={styles.footer}>
                            <View style={[styles.footerSide, { flexBasis: sideWidth }]}>
                                {counter.type === 'SHARED' && (
                                    <Pressable
                                        accessibilityRole='button'
                                        accessibilityLabel={`Members of ${counter.title}${otherMemberOnline ? ', someone is online' : ''}`}
                                        onPress={() => {
                                            hapticFeedback();
                                            onMembers(counter);
                                        }}
                                        style={({ pressed }) => [
                                            styles.membersButton,
                                            pressed && styles.incrementPressed,
                                        ]}
                                        testID={`counter-${counter.id}-members`}
                                    >
                                        <Svg
                                            aria-hidden
                                            width={20}
                                            height={20}
                                            viewBox='0 0 24 24'
                                            fill='none'
                                            stroke={otherMemberOnline ? colors.link : colors.muted}
                                            testID={`counter-${counter.id}-presence`}
                                            strokeWidth={1.8}
                                            strokeLinecap='round'
                                            strokeLinejoin='round'
                                        >
                                            <Circle cx={9} cy={8} r={3} />
                                            <Path d='M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v2' />
                                        </Svg>
                                    </Pressable>
                                )}
                            </View>
                            {progress && (
                                <View style={styles.progress}>
                                    {progress.reached && (
                                        <Svg
                                            aria-hidden
                                            width={16}
                                            height={16}
                                            viewBox='0 0 24 24'
                                            fill='none'
                                            testID={`counter-${counter.id}-goal-reached`}
                                        >
                                            <Path
                                                d='M5 12l4 4L19 6'
                                                stroke={colors.success}
                                                strokeWidth={2.5}
                                                strokeLinecap='round'
                                                strokeLinejoin='round'
                                            />
                                        </Svg>
                                    )}
                                    <Text
                                        numberOfLines={2}
                                        adjustsFontSizeToFit
                                        minimumFontScale={0.7}
                                        accessibilityLabel={
                                            progress.reached ? `${progress.caption}, goal reached` : undefined
                                        }
                                        style={[styles.progressText, progress.reached && styles.progressReached]}
                                        testID={`counter-${counter.id}-progress`}
                                    >
                                        {progress.caption}
                                    </Text>
                                </View>
                            )}
                            <View style={[styles.footerSide, styles.footerEnd]}>
                                <Pressable
                                    accessibilityLabel={`Change increment for ${counter.title}, currently ${increment}`}
                                    accessibilityRole='button'
                                    onLayout={(event) => setSideWidth(Math.ceil(event.nativeEvent.layout.width))}
                                    onPress={() => {
                                        hapticFeedback();
                                        onEditIncrement(counter);
                                    }}
                                    style={({ pressed }) => [
                                        styles.incrementButton,
                                        pressed && styles.incrementPressed,
                                    ]}
                                    testID={`counter-${counter.id}-increment`}
                                >
                                    <Text style={styles.incrementText}>± {increment}</Text>
                                </Pressable>
                            </View>
                        </View>
                        {failedCounterIds.has(counter.id) && (
                            <Pressable
                                accessibilityRole='button'
                                accessibilityLabel={`Edit ${counter.title} to resolve its sync error`}
                                onPress={() => onEdit(counter)}
                                style={({ pressed }) => [styles.syncRecovery, pressed && styles.incrementPressed]}
                                testID={`counter-${counter.id}-sync-error`}
                            >
                                <Text accessibilityLiveRegion='polite' style={styles.syncError}>
                                    Not synced
                                </Text>
                                <Text style={styles.incrementText}>Edit</Text>
                            </Pressable>
                        )}
                    </Animated.View>
                )}
            </Animated.View>
        </LayoutAnimationConfig>
    );
}

export const counterLayoutTransition = LinearTransition.duration(280)
    .easing(Easing.out(Easing.cubic))
    .reduceMotion(ReduceMotion.System);
const controlsEntering = FadeIn.duration(180).delay(80).reduceMotion(ReduceMotion.System);
const controlsExiting = FadeOut.duration(120).reduceMotion(ReduceMotion.System);

const styles = StyleSheet.create({
    card: {
        gap: 18,
        paddingTop: 16,
        paddingRight: 20,
        paddingBottom: 20,
        paddingLeft: 26,
        backgroundColor: colors.surface,
        borderRadius: 16,
        boxShadow: '0 3px 10px rgba(0, 0, 0, 0.12)',
        elevation: 3,
        overflow: 'hidden',
    },
    controls: { gap: 18 },
    syncRecovery: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        minHeight: 44,
        borderRadius: 8,
    },
    syncError: { color: colors.danger, fontSize: 14 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    title: {
        flexShrink: 1,
        color: colors.text,
        fontFamily: fonts.display,
        fontSize: 24,
        fontWeight: '700',
    },
    titleRow: {
        flex: 1,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        gap: 8,
    },
    metric: {
        flexShrink: 1,
        color: colors.muted,
        fontSize: 14,
        lineHeight: 20,
    },
    incrementButton: {
        minWidth: 48,
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 10,
    },
    membersButton: {
        minWidth: 48,
        minHeight: 48,
        marginLeft: -14,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 10,
    },
    incrementPressed: {
        backgroundColor: colors.input,
    },
    incrementText: {
        color: colors.link,
        fontSize: 16,
        fontWeight: '600',
        fontVariant: ['tabular-nums'],
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: -12,
        marginBottom: -12,
    },
    footerSide: { flexGrow: 1, flexShrink: 0, alignItems: 'flex-start' },
    footerEnd: { alignItems: 'flex-end' },
    progress: {
        flexShrink: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    progressText: {
        flexShrink: 1,
        color: colors.muted,
        fontSize: 14,
        lineHeight: 20,
        textAlign: 'center',
        fontVariant: ['tabular-nums'],
    },
    progressReached: { color: colors.success },
    menuButton: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
