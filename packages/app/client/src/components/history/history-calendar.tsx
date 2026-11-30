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
    // The width of one day.
    cellWidth: number;
    onSelect: (date: HistoryDate) => void;
};

// The height of the date above the box of a day.
const DATE_HEIGHT = 20;
// The space between the boxes of two days.
const GAP = 6;
// The size of the check mark, as a part of the height of the box.
const CHECK_SIZE = 0.6;

// A date of the calendar, at noon. Its weekday and its month are the same in each time zone.
const calendarDate = (year: number, month: number, day: number) => new Date(year, month - 1, day, 12);
const dateName = (date: Date) => date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const isAfter = (a: HistoryDate, b: HistoryDate) =>
    Date.UTC(a.year, a.month - 1, a.day) > Date.UTC(b.year, b.month - 1, b.day);
const twoDigits = (value: number) => String(value).padStart(2, '0');
// The id of a date, for example 2026-11-18.
export const dateId = ({ year, month, day }: HistoryDate) => `${year}-${twoDigits(month)}-${twoDigits(day)}`;

// The names of the weekdays, above the months.
export function HistoryWeekdays({ counter }: { counter: ClientCounter }) {
    const firstWeekday = firstWeekdayOf(counter);
    // 4 January 1970 was a Sunday, which is weekday 1.
    const weekdays = Array.from({ length: 7 }, (_, column) => new Date(1970, 0, 3 + firstWeekday + column, 12));
    return (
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
    );
}

// The days of one month. Each day is its date above a box with round corners. The box has the result.
export function HistoryCalendar({ counter, year, month, today, summaries, cellWidth, onSelect }: HistoryCalendarProps) {
    const cells = monthCells(year, month, firstWeekdayOf(counter));
    // The box of a day is a square. On a wide screen it is less high than wide.
    const boxWidth = cellWidth - GAP;
    const boxHeight = Math.min(64, boxWidth);
    const textSize = Math.min(boxHeight * 0.36, 22);

    return (
        <View testID={`history-calendar-${year}-${twoDigits(month)}`}>
            {Array.from({ length: cells.length / 7 }, (_, row) => (
                <View key={row} style={styles.week}>
                    {cells.slice(row * 7, row * 7 + 7).map((day, column) => {
                        if (!day) return <View key={`empty-${column}`} style={styles.cell} />;
                        const date = { year, month, day };
                        const id = dateId(date);
                        const future = isAfter(date, today);
                        // A day after today has no result.
                        const summary = future ? undefined : summaries.get(day);
                        const isToday = today.year === year && today.month === month && today.day === day;
                        const reached = Boolean(summary?.reached);
                        // The part of the goal that the day has, as a whole percent. Only a day that
                        // reached the goal is complete, so a day below the goal shows 99% at most.
                        // With no goal, the day shows its count.
                        const text = summary
                            ? (counter.goal == null
                                  ? String(summary.count)
                                  : `${Math.min(99, Math.round((summary.count / counter.goal) * 100))}%`
                              ).replace('-', '−')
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
                                    onSelect(date);
                                }}
                                style={styles.cell}
                                testID={`history-day-${id}`}
                            >
                                {({ pressed }) => (
                                    <>
                                        <View style={[styles.date, isToday && styles.today]}>
                                            <Text
                                                // The sizes of a day are in points, on each platform.
                                                allowFontScaling={false}
                                                style={[
                                                    styles.dateText,
                                                    isToday && styles.todayText,
                                                    future && styles.futureText,
                                                ]}
                                            >
                                                {day}
                                            </Text>
                                        </View>
                                        <View
                                            style={[
                                                styles.box,
                                                { height: boxHeight },
                                                future && styles.futureBox,
                                                pressed && styles.pressed,
                                                reached && styles.reached,
                                            ]}
                                        >
                                            {reached ? (
                                                <Svg
                                                    aria-hidden
                                                    width={boxHeight * CHECK_SIZE}
                                                    height={boxHeight * CHECK_SIZE}
                                                    viewBox='0 0 24 24'
                                                    fill='none'
                                                    testID={`history-day-${id}-reached`}
                                                >
                                                    <Path
                                                        d='M5 12l4 4L19 6'
                                                        stroke={colors.onPrimary}
                                                        strokeWidth={2.5}
                                                        strokeLinecap='round'
                                                        strokeLinejoin='round'
                                                    />
                                                </Svg>
                                            ) : (
                                                Boolean(text) && (
                                                    <Text
                                                        allowFontScaling={false}
                                                        numberOfLines={1}
                                                        adjustsFontSizeToFit
                                                        minimumFontScale={0.6}
                                                        style={[
                                                            styles.resultText,
                                                            // A long result gets a smaller size. A character is about 0.7 of the size wide.
                                                            {
                                                                fontSize: Math.max(
                                                                    9,
                                                                    Math.min(
                                                                        textSize,
                                                                        (boxWidth - 8) / (0.7 * text.length),
                                                                    ),
                                                                ),
                                                            },
                                                        ]}
                                                        testID={`history-day-${id}-summary`}
                                                    >
                                                        {text}
                                                    </Text>
                                                )
                                            )}
                                        </View>
                                    </>
                                )}
                            </Pressable>
                        );
                    })}
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    week: { flexDirection: 'row' },
    weekday: {
        flex: 1,
        paddingVertical: 8,
        color: colors.muted,
        fontSize: 12,
        fontWeight: '600',
        textAlign: 'center',
    },
    cell: { flex: 1, alignItems: 'center', paddingHorizontal: GAP / 2, paddingBottom: 10 },
    // The date is near its box. The date of today has a white fill, a little wider than its number.
    date: {
        minWidth: 34,
        height: DATE_HEIGHT,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
        paddingHorizontal: 10,
        borderRadius: DATE_HEIGHT / 2,
    },
    today: { backgroundColor: colors.text },
    dateText: {
        color: colors.muted,
        fontFamily: fonts.display,
        fontSize: 12,
        fontWeight: '600',
        fontVariant: ['tabular-nums'],
    },
    todayText: { color: colors.background, fontWeight: '800' },
    futureText: { color: colors.border },
    box: {
        alignSelf: 'stretch',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.divider,
        borderRadius: 10,
        borderCurve: 'continuous',
    },
    futureBox: { opacity: 0.5 },
    pressed: { backgroundColor: colors.surface },
    reached: { borderColor: colors.successFill, backgroundColor: colors.successFill },
    resultText: {
        color: colors.muted,
        fontFamily: fonts.display,
        fontWeight: '700',
        fontVariant: ['tabular-nums'],
        textAlign: 'center',
    },
});
