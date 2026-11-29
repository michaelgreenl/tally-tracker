import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useNetworkState } from 'expo-network';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    AppState,
    Pressable,
    ScrollView,
    StyleSheet,
    useWindowDimensions,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Text } from '../components/shared/text';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { ActionMenu } from '../components/shared/action-menu';
import { BackButton } from '../components/shared/back-button';
import { Snackbar } from '../components/shared/snackbar';
import { SyncIndicator } from '../components/counters/sync-indicator';
import { HistoryCalendar } from '../components/history/history-calendar';
import { HistoryDaySheet } from '../components/history/history-day-sheet';
import { deviceTimeZone, useCounters } from '../contexts/counter-context';
import { useSession } from '../contexts/session-context';
import { useCounterHistory } from '../hooks/use-counter-history';
import { hapticFeedback } from '../infra/feedback/haptics';
import { dateOf, dayRuleOf, monthSummaries } from '../utils/counter-history';

import type { ClientCounter, EditCounterChangesRequest } from '@tally/core/client';
import type { DaySummary, HistoryDate } from '../utils/counter-history';

export default function HistoryScreen() {
    const session = useSession();
    const { counters, loading } = useCounters();
    const { counter: counterId } = useLocalSearchParams<{ counter?: string }>();
    const counter = counters.find((item) => item.id === counterId);

    // The history is on the server. A guest has no account there.
    if (!session.isAuthenticated) return <Redirect href='/home' />;
    if (!counter) {
        // The counters load first when the app opens on this page.
        if (!loading) return <Redirect href='/home' />;
        return (
            <View style={styles.loading}>
                <ActivityIndicator color={colors.link} size='large' />
            </View>
        );
    }
    return <CounterHistory counter={counter} />;
}

const NO_SUMMARIES: ReadonlyMap<number, DaySummary> = new Map();

function Chevron({ direction, color = colors.text }: { direction: 'left' | 'right' | 'down'; color?: string }) {
    const paths = { left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7' };
    return (
        <Svg aria-hidden width={20} height={20} viewBox='0 0 24 24' fill='none'>
            <Path d={paths[direction]} stroke={color} strokeWidth={2.2} strokeLinecap='round' strokeLinejoin='round' />
        </Svg>
    );
}

function CounterHistory({ counter }: { counter: ClientCounter }) {
    const router = useRouter();
    const network = useNetworkState();
    const { counters, editHistory } = useCounters();
    const { width } = useWindowDimensions();
    const rule = dayRuleOf(counter, deviceTimeZone());
    // The time now, from when the page opened, the app became active, or a day opened.
    const [now, setNow] = useState(() => Date.now());
    const today = dateOf(rule, now);
    const [shown, setShown] = useState({ year: today.year, month: today.month });
    const { year, month } = shown;
    const history = useCounterHistory(counter, rule, year, month);
    // The day of the sheet. It stays while the sheet closes.
    const [day, setDay] = useState<HistoryDate | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [notice, setNotice] = useState('');
    const others = counters.filter((item) => item.id !== counter.id);
    const isCurrentMonth = year === today.year && month === today.month;
    const summaries = history.complete
        ? monthSummaries(counter, rule, history.changes, history.countBefore, year, month)
        : NO_SUMMARIES;

    useEffect(() => {
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') setNow(Date.now());
        });
        return () => subscription.remove();
    }, []);

    function changeMonth(step: -1 | 1) {
        hapticFeedback();
        const next = new Date(Date.UTC(year, month - 1 + step, 1));
        setShown({ year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 });
    }

    async function save(edits: EditCounterChangesRequest) {
        const result = await editHistory(counter.id, edits);
        if (result.success) history.reload();
        else setNotice(result.message);
        return result.success;
    }

    const title = (
        <Text accessibilityRole='header' aria-level={1} numberOfLines={1} style={styles.title} testID='history-title'>
            {counter.title}
        </Text>
    );

    return (
        <>
            <Head>
                <title>Tally | History</title>
            </Head>
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <View style={styles.headerSide}>
                        <BackButton
                            onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
                            testID='history-back'
                        />
                    </View>
                    <View style={styles.headerCenter}>
                        {others.length ? (
                            // The other counters. A choice changes the counter of this page, and opens no new page.
                            <ActionMenu
                                // A new menu for each counter: the iOS menu keeps the width of its first name.
                                key={counter.id}
                                label={`History of ${counter.title}. Choose another counter.`}
                                testID='history-counter'
                                actions={others.map((item) => ({
                                    id: item.id,
                                    label: item.title,
                                    onPress: () => router.setParams({ counter: item.id }),
                                }))}
                            >
                                <View style={[styles.titleButton, { maxWidth: width - 150 }]}>
                                    {title}
                                    <Chevron direction='down' />
                                </View>
                            </ActionMenu>
                        ) : (
                            title
                        )}
                    </View>
                    <View style={[styles.headerSide, styles.headerEnd]}>
                        <SyncIndicator
                            status={
                                history.status === 'loading'
                                    ? 'syncing'
                                    : history.status === 'loaded'
                                      ? 'synced'
                                      : network.isConnected === false
                                        ? 'offline'
                                        : 'error'
                            }
                        />
                    </View>
                </View>

                <ScrollView contentContainerStyle={styles.content}>
                    <View style={styles.monthBar}>
                        <Pressable
                            accessibilityLabel='Previous month'
                            accessibilityRole='button'
                            onPress={() => changeMonth(-1)}
                            style={({ pressed }) => [styles.monthButton, pressed && styles.pressed]}
                            testID='history-previous-month'
                        >
                            <Chevron direction='left' />
                        </Pressable>
                        <Text accessibilityRole='header' aria-level={2} style={styles.month} testID='history-month'>
                            {new Date(year, month - 1, 1, 12).toLocaleDateString(undefined, {
                                month: 'long',
                                year: 'numeric',
                            })}
                        </Text>
                        <Pressable
                            accessibilityLabel='Next month'
                            accessibilityRole='button'
                            // No day after today has a history.
                            disabled={isCurrentMonth}
                            onPress={() => changeMonth(1)}
                            style={({ pressed }) => [styles.monthButton, pressed && styles.pressed]}
                            testID='history-next-month'
                        >
                            <Chevron direction='right' color={isCurrentMonth ? colors.divider : colors.text} />
                        </Pressable>
                    </View>
                    <HistoryCalendar
                        counter={counter}
                        year={year}
                        month={month}
                        today={today}
                        summaries={summaries}
                        onSelect={(selected) => {
                            setNow(Date.now());
                            setDay({ year, month, day: selected });
                            setSheetOpen(true);
                        }}
                    />
                </ScrollView>

                {day && (
                    <HistoryDaySheet
                        visible={sheetOpen}
                        counter={counter}
                        rule={rule}
                        date={day}
                        changes={history.changes}
                        now={now}
                        notice={notice}
                        onDismissNotice={() => setNotice('')}
                        onSave={save}
                        onClose={() => setSheetOpen(false)}
                    />
                )}
                {/* The sheet shows the message while it is open. */}
                <Snackbar message={sheetOpen ? '' : notice} onDismiss={() => setNotice('')} />
            </SafeAreaView>
        </>
    );
}

const styles = StyleSheet.create({
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
    safeArea: { flex: 1, backgroundColor: colors.background },
    header: {
        minHeight: 62,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 20,
        backgroundColor: colors.background,
    },
    // The two sides have the same width, so the name is in the center.
    headerSide: { width: 44, alignItems: 'flex-start' },
    headerEnd: { alignItems: 'flex-end' },
    headerCenter: { flex: 1, alignItems: 'center' },
    titleButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
    title: {
        flexShrink: 1,
        color: colors.onPrimary,
        fontFamily: fonts.display,
        fontSize: 20,
        fontWeight: '800',
        textAlign: 'center',
    },
    content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 20, paddingTop: 8, paddingBottom: 42 },
    monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
    monthButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
    pressed: { backgroundColor: colors.surface },
    month: { color: colors.text, fontFamily: fonts.display, fontSize: 18, fontWeight: '700' },
});
