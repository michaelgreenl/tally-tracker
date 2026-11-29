import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from '../shared/text';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';
import { hapticFeedback } from '../../infra/feedback/haptics';
import { firstWeekdayOf, monthCells } from '../../utils/counter-history';

import type { ClientCounter } from '@tally/core/client';
import type { DaySummary, HistoryDate } from '../../utils/counter-history';

type HistoryCalendarProps = {
    counter: ClientCounter;
    year: number;
    month: number;
    // The day of today. Later days are not available.
    today: HistoryDate;
    summaries: ReadonlyMap<number, DaySummary>;
    onSelect: (day: number) => void;
};

// A date of the calendar, at noon. Its weekday and its month are the same in each time zone.
const calendarDate = (year: number, month: number, day: number) => new Date(year, month - 1, day, 12);
const dateName = (date: Date) => date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const isAfter = (a: HistoryDate, b: HistoryDate) =>
    Date.UTC(a.year, a.month - 1, a.day) > Date.UTC(b.year, b.month - 1, b.day);

export function HistoryCalendar({ counter, year, month, today, summaries, onSelect }: HistoryCalendarProps) {
    const firstWeekday = firstWeekdayOf(counter);
    const cells = monthCells(year, month, firstWeekday);
    // 4 January 1970 was a Sunday, which is weekday 1.
    const weekdays = Array.from({ length: 7 }, (_, column) => new Date(1970, 0, 3 + firstWeekday + column, 12));

    return (
        <View style={styles.calendar} testID='history-calendar'>
            <View style={styles.week}>
                {weekdays.map((weekday) => (
                    <Text
                        key={weekday.getDate()}
                        accessibilityLabel={weekday.toLocaleDateString(undefined, { weekday: 'long' })}
                        style={styles.weekday}
                    >
                        {weekday.toLocaleDateString(undefined, { weekday: 'narrow' })}
                    </Text>
                ))}
            </View>
            {Array.from({ length: cells.length / 7 }, (_, row) => (
                <View key={row} style={styles.week}>
                    {cells.slice(row * 7, row * 7 + 7).map((day, column) => {
                        if (!day) return <View key={`empty-${column}`} style={styles.cell} />;
                        const summary = summaries.get(day);
                        const future = isAfter({ year, month, day }, today);
                        const isToday = today.year === year && today.month === month && today.day === day;
                        const reached = Boolean(summary?.reached);
                        const text = summary
                            ? counter.goal == null
                                ? String(summary.total)
                                : `${summary.count}/${counter.goal}`
                            : '';
                        const spoken = reached
                            ? 'goal reached'
                            : counter.goal == null
                              ? text
                              : summary && `${summary.count} of ${counter.goal}`;
                        return (
                            <Pressable
                                key={day}
                                accessibilityRole='button'
                                accessibilityLabel={[dateName(calendarDate(year, month, day)), spoken]
                                    .filter(Boolean)
                                    .join(', ')}
                                disabled={future}
                                onPress={() => {
                                    hapticFeedback();
                                    onSelect(day);
                                }}
                                style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
                                testID={`history-day-${day}`}
                            >
                                <View style={[styles.date, isToday && styles.today]}>
                                    <Text
                                        style={[
                                            styles.dateText,
                                            isToday && styles.todayText,
                                            future && styles.futureText,
                                        ]}
                                    >
                                        {day}
                                    </Text>
                                </View>
                                <View style={styles.summary}>
                                    {reached ? (
                                        <Svg
                                            aria-hidden
                                            width={18}
                                            height={18}
                                            viewBox='0 0 24 24'
                                            fill='none'
                                            testID={`history-day-${day}-reached`}
                                        >
                                            <Path
                                                d='M5 12l4 4L19 6'
                                                stroke={colors.success}
                                                strokeWidth={2.5}
                                                strokeLinecap='round'
                                                strokeLinejoin='round'
                                            />
                                        </Svg>
                                    ) : (
                                        Boolean(text) && (
                                            <Text
                                                numberOfLines={1}
                                                adjustsFontSizeToFit
                                                minimumFontScale={0.6}
                                                style={styles.summaryText}
                                                testID={`history-day-${day}-summary`}
                                            >
                                                {text}
                                            </Text>
                                        )
                                    )}
                                </View>
                            </Pressable>
                        );
                    })}
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    calendar: { gap: 4 },
    week: { flexDirection: 'row' },
    weekday: {
        flex: 1,
        paddingVertical: 8,
        color: colors.muted,
        fontSize: 12,
        fontWeight: '600',
        textAlign: 'center',
    },
    cell: { flex: 1, minHeight: 68, alignItems: 'center', paddingVertical: 4, borderRadius: 12 },
    pressed: { backgroundColor: colors.surface },
    date: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    today: { backgroundColor: colors.primary },
    dateText: {
        color: colors.text,
        fontFamily: fonts.display,
        fontSize: 15,
        fontWeight: '600',
        fontVariant: ['tabular-nums'],
    },
    todayText: { color: colors.onPrimary, fontWeight: '800' },
    futureText: { color: colors.border },
    summary: { height: 22, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
    summaryText: { color: colors.muted, fontSize: 11, fontVariant: ['tabular-nums'], textAlign: 'center' },
});
