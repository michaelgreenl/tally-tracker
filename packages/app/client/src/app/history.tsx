import { Redirect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useNetworkState } from 'expo-network';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Text } from '../components/shared/text';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { ActionMenu } from '../components/shared/action-menu';
import { AuthLink } from '../components/shared/auth-form';
import { BackButton } from '../components/shared/back-button';
import { Snackbar } from '../components/shared/snackbar';
import { SyncIndicator } from '../components/counters/sync-indicator';
import { HistoryCalendar, HistoryWeekdays } from '../components/history/history-calendar';
import { HistoryDaySheet } from '../components/history/history-day-sheet';
import { deviceTimeZone, useCounters } from '../contexts/counter-context';
import { useSession } from '../contexts/session-context';
import { markFailedSave, useCounterHistory } from '../hooks/use-counter-history';
import { dateOf, dayRuleOf, dayWindow, monthSummaries } from '../utils/counter-history';

import { BASIC_HISTORY_MONTHS } from '@tally/core/client';
import type { ClientCounter, EditCounterChangesRequest } from '@tally/core/client';
import type { DayRule, DaySummary, HistoryDate } from '../utils/counter-history';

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
    // Each counter starts at the month of today.
    return <CounterHistory key={counter.id} counter={counter} />;
}

const NO_SUMMARIES: ReadonlyMap<number, DaySummary> = new Map();
// The page starts with this number of months. It adds the same number when the user gets to the earliest month.
const MONTH_BATCH = 12;
const MAX_WIDTH = 720;
const PADDING = 20;

type Month = { year: number; month: number };
type MonthStatus = 'loading' | 'loaded' | 'failed';
type HistoryMonthProps = Month & {
    counter: ClientCounter;
    rule: DayRule;
    today: HistoryDate;
    cellWidth: number;
    version: number;
    onSelect: (date: HistoryDate) => void;
    // `null` when the month goes out of the list.
    onStatus: (month: string, status: MonthStatus | null) => void;
};

// One month of the list. It loads its changes when the list shows it.
const HistoryMonth = memo(function HistoryMonth({
    counter,
    rule,
    year,
    month,
    today,
    cellWidth,
    version,
    onSelect,
    onStatus,
}: HistoryMonthProps) {
    const history = useCounterHistory(
        counter,
        rule,
        year,
        month,
        version,
        year === today.year && month === today.month,
    );
    const summaries = history.complete
        ? monthSummaries(counter, rule, history.changes, history.countBefore, year, month)
        : NO_SUMMARIES;
    const id = `${year}-${String(month).padStart(2, '0')}`;

    useEffect(() => {
        onStatus(id, history.status);
        return () => onStatus(id, null);
    }, [id, history.status, onStatus]);

    return (
        <View style={styles.monthBlock}>
            <Text accessibilityRole='header' aria-level={2} style={styles.month} testID={`history-month-${id}`}>
                {new Date(year, month - 1, 1, 12).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </Text>
            <HistoryCalendar
                counter={counter}
                year={year}
                month={month}
                today={today}
                summaries={summaries}
                cellWidth={cellWidth}
                onSelect={onSelect}
            />
        </View>
    );
});

function CounterHistory({ counter }: { counter: ClientCounter }) {
    const router = useRouter();
    const session = useSession();
    const network = useNetworkState();
    const { counters, editHistory } = useCounters();
    const { width } = useWindowDimensions();
    const { zone, minute } = dayRuleOf(counter, deviceTimeZone());
    const rule = useMemo(() => ({ zone, minute }), [zone, minute]);
    // The time now, from when the page opened, the app became active, or a day opened.
    const [now, setNow] = useState(() => Date.now());
    const date = dateOf(rule, now);
    const today = useMemo(
        () => ({ year: date.year, month: date.month, day: date.day }),
        [date.year, date.month, date.day],
    );
    // The months of the list, from the month of today to earlier months.
    const [monthCount, setMonthCount] = useState(MONTH_BATCH);
    // The list ends at the month in which the counter started. A counter that the server did not
    // send at this time has no start, so its list has no end.
    const started = counter.createdAt ? dateOf(rule, Date.parse(counter.createdAt)) : null;
    const monthLimit = started
        ? Math.max(1, (today.year - started.year) * 12 + today.month - started.month + 1)
        : Infinity;
    const allowedMonths = Math.min(monthLimit, session.isPremium ? Infinity : BASIC_HISTORY_MONTHS);
    const shownMonths = Math.min(monthCount, allowedMonths);
    // The sheet shows no day before the first day of the earliest month that the list can show.
    const firstDate = useMemo(() => {
        if (allowedMonths === Infinity) return null;
        const first = new Date(Date.UTC(today.year, today.month - allowedMonths, 1));
        return { year: first.getUTCFullYear(), month: first.getUTCMonth() + 1, day: 1 };
    }, [allowedMonths, today.year, today.month]);
    const months = useMemo(
        () =>
            Array.from({ length: shownMonths }, (_, index): Month => {
                const first = new Date(Date.UTC(today.year, today.month - 1 - index, 1));
                return { year: first.getUTCFullYear(), month: first.getUTCMonth() + 1 };
            }),
        [shownMonths, today.year, today.month],
    );
    // A new version after an edit. Each month then loads again.
    const [version, setVersion] = useState(0);
    const [statuses, setStatuses] = useState<Record<string, MonthStatus>>({});
    // The day of the sheet. It stays while the sheet closes.
    const [day, setDay] = useState<HistoryDate | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const closedAt = useRef(0);
    // A save keeps the page, so a save that fails can open its draft again. A Back during the save
    // goes back after the save works.
    const navigation = useNavigation();
    const leave = useRef<(() => void) | null>(null);
    usePreventRemove(saving, ({ data }) => {
        leave.current = () => navigation.dispatch(data.action);
    });
    // The changes for the sheet, from the month of its day.
    const shownDay = day ?? today;
    const history = useCounterHistory(
        counter,
        rule,
        shownDay.year,
        shownDay.month,
        version,
        shownDay.year === today.year && shownDay.month === today.month,
    );
    const others = counters.filter((item) => item.id !== counter.id);
    const cellWidth = (Math.min(width, MAX_WIDTH) - 2 * PADDING) / 7;
    const loads = Object.values(statuses);

    useEffect(() => {
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') setNow(Date.now());
        });
        return () => subscription.remove();
    }, []);

    // When the day ends, the next day is today, and its cell opens.
    useEffect(() => {
        const timer = setTimeout(() => setNow(Date.now()), dayWindow(rule, today).end - Date.now() + 1000);
        return () => clearTimeout(timer);
    }, [rule, today]);

    const openDay = useCallback(
        (selected: HistoryDate) => {
            // The sheet keeps its day until its save ends. A save that fails opens that day again.
            if (saving) return;
            setNow(Date.now());
            setDay(selected);
            setSheetOpen(true);
        },
        [saving],
    );

    const reportStatus = useCallback((month: string, status: MonthStatus | null) => {
        setStatuses((current) => {
            if ((current[month] ?? null) === status) return current;
            const { [month]: _, ...rest } = current;
            return status ? { ...rest, [month]: status } : rest;
        });
    }, []);

    const renderMonth = useCallback(
        ({ item }: { item: Month }) => (
            <HistoryMonth
                counter={counter}
                rule={rule}
                year={item.year}
                month={item.month}
                today={today}
                cellWidth={cellWidth}
                version={version}
                onSelect={openDay}
                onStatus={reportStatus}
            />
        ),
        [counter, rule, today, cellWidth, version, openDay, reportStatus],
    );

    async function save(edits: EditCounterChangesRequest) {
        setSaving(true);
        // The message of an earlier failed save does not stay after this save.
        setNotice('');
        const result = await editHistory(counter.id, edits);
        setSaving(false);
        const goBack = leave.current;
        leave.current = null;
        // A save with no answer can be on the server, so the months load again after each save.
        setVersion((value) => value + 1);
        if (result.success) {
            // A Back from the time of the save leaves only this page, not a page that opened during the save.
            if (navigation.isFocused()) goBack?.();
        } else {
            if (day) markFailedSave(counter.id, day.year, day.month);
            setNotice(result.message);
            // A sheet that closed with a draft opens again, with the draft. It must be down first, and it
            // waits until History is the page on top again.
            setTimeout(
                () => {
                    if (navigation.isFocused()) {
                        setSheetOpen(true);
                        return;
                    }
                    const stop = navigation.addListener('focus', () => {
                        stop();
                        setSheetOpen(true);
                    });
                },
                Math.max(0, closedAt.current + 500 - Date.now()),
            );
        }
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
                                    // The counter of the page stays until a save ends.
                                    onPress: () => {
                                        if (!saving) router.setParams({ counter: item.id });
                                    },
                                }))}
                            >
                                <View style={[styles.titleButton, { maxWidth: width - 150 }]}>
                                    {title}
                                    <Svg aria-hidden width={20} height={20} viewBox='0 0 24 24' fill='none'>
                                        <Path
                                            d='M5 9l7 7 7-7'
                                            stroke={colors.text}
                                            strokeWidth={2.2}
                                            strokeLinecap='round'
                                            strokeLinejoin='round'
                                        />
                                    </Svg>
                                </View>
                            </ActionMenu>
                        ) : (
                            title
                        )}
                    </View>
                    <View style={[styles.headerSide, styles.headerEnd]}>
                        {/* The months that the list shows: one that loads, or one with no answer. */}
                        <SyncIndicator
                            status={
                                !loads.length || loads.includes('loading')
                                    ? 'syncing'
                                    : !loads.includes('failed')
                                      ? 'synced'
                                      : network.isConnected === false
                                        ? 'offline'
                                        : 'error'
                            }
                        />
                    </View>
                </View>

                <View style={styles.weekdays}>
                    <HistoryWeekdays counter={counter} />
                </View>
                {/* The month of today is at the bottom. Earlier months are above it. */}
                <FlatList
                    inverted
                    data={months}
                    keyExtractor={(item) => `${item.year}-${item.month}`}
                    renderItem={renderMonth}
                    onEndReached={() => setMonthCount((value) => Math.min(value + MONTH_BATCH, monthLimit))}
                    onEndReachedThreshold={1}
                    // A month loads its changes when the list makes it. The list makes only the months near the screen.
                    initialNumToRender={2}
                    maxToRenderPerBatch={2}
                    windowSize={3}
                    showsVerticalScrollIndicator={false}
                    ListHeaderComponent={<View style={styles.end} />}
                    // The list is upside down, so its footer is above the earliest month.
                    ListFooterComponent={
                        !session.isPremium && monthLimit > BASIC_HISTORY_MONTHS ? (
                            <AuthLink href='/upgrade' style={styles.premium} testID='history-premium'>
                                See full history with Premium
                            </AuthLink>
                        ) : null
                    }
                    contentContainerStyle={styles.content}
                    testID='history-months'
                />

                {day && (
                    <HistoryDaySheet
                        visible={sheetOpen}
                        counter={counter}
                        viewerId={session.user?.id ?? ''}
                        firstDate={firstDate}
                        rule={rule}
                        date={day}
                        changes={history.changes}
                        complete={history.complete}
                        status={history.status}
                        stale={history.stale}
                        onRetry={() => setVersion((value) => value + 1)}
                        now={now}
                        notice={notice}
                        onDismissNotice={() => setNotice('')}
                        onSave={save}
                        onChangeDate={setDay}
                        onClose={() => {
                            closedAt.current = Date.now();
                            setSheetOpen(false);
                        }}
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
    weekdays: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: PADDING },
    content: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: PADDING },
    // The space below the month of today.
    end: { height: 32 },
    monthBlock: { paddingTop: 20 },
    // The link starts at the same place as the name of a month.
    premium: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6, paddingTop: 20 },
    month: {
        marginBottom: 6,
        paddingHorizontal: 6,
        color: colors.text,
        fontFamily: fonts.display,
        fontSize: 18,
        fontWeight: '700',
    },
});
