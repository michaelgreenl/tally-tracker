import { addCounterAmount, REQUEST_FAILED_MESSAGE } from '@tally/core/client';
import { useEffect, useRef, useState } from 'react';
import {
    AccessibilityInfo,
    ActivityIndicator,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    useWindowDimensions,
    View,
} from 'react-native';
import Animated, {
    FadeIn,
    FadeOut,
    LayoutAnimationConfig,
    LinearTransition,
    ReduceMotion,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { GestureDetector, Pressable as SwipePressable, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Text } from '../shared/text';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';
import { hapticFeedback } from '../../infra/feedback/haptics';
import {
    addDays,
    amountText,
    dayActions,
    dayHours,
    dayWindow,
    historyEdits,
    instantInDay,
    minuteOfDay,
} from '../../utils/counter-history';
import { Snackbar } from '../shared/snackbar';
import { SwipeToRemove } from '../shared/swipe-to-remove';
import { TimePicker } from '../shared/time-picker';
import { ToolbarButton } from '../shared/toolbar-button';
import { CounterSheet } from '../counters/counter-sheet';
import { CounterStepper, counterNumberStyle } from '../counters/counter-stepper';

import type { ClientCounter, EditCounterChangesRequest } from '@tally/core/client';
import type { DayRule, HistoryAction, HistoryChange, HistoryDate } from '../../utils/counter-history';

type HistoryDaySheetProps = {
    visible: boolean;
    counter: ClientCounter;
    // The account that looks at the day.
    viewerId: string;
    // The earliest day that the page shows. Null when the page has no first day.
    firstDate: HistoryDate | null;
    rule: DayRule;
    date: HistoryDate;
    changes: readonly HistoryChange[];
    // False when the changes of the day are not known: they load, or the server gave no answer.
    complete: boolean;
    // The result of the last request for the changes.
    status: 'loading' | 'loaded' | 'failed';
    // A save of this month failed, so the server can have changes that the actions here do not show. No edit starts
    // until a later load answers.
    stale: boolean;
    // Asks for the changes again.
    onRetry: () => void;
    // The time at which the sheet opened.
    now: number;
    // A message about a save that failed.
    notice: string;
    onDismissNotice: () => void;
    // Saves the edits. False when the save failed.
    onSave: (edits: EditCounterChangesRequest) => Promise<boolean>;
    // A swipe to the left or to the right shows the next day or the day before.
    onChangeDate: (date: HistoryDate) => void;
    onClose: () => void;
};

const HOUR = 3_600_000;
const MINUTE = 60_000;
// The space above the first hour line, for the top half of its label.
const HOUR_LABEL_SPACE = 12;
// The iOS sheet has this space above its content, below the drag indicator.
const SHEET_TOP_SPACE = Platform.OS === 'ios' ? 16 : 0;
// The sheet opens at this part of the screen height. The user can pull it to the full height.
const START_HEIGHT = 0.7;

// As the counter cards do when a reorder starts, the rows fade and slide together.
const rowLayout = LinearTransition.duration(280).reduceMotion(ReduceMotion.System);
const rowEntering = FadeIn.duration(180).delay(80).reduceMotion(ReduceMotion.System);
const rowExiting = FadeOut.duration(120).reduceMotion(ReduceMotion.System);

const hourText = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric' });
const timeText = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function HistoryDaySheet({
    visible,
    counter,
    viewerId,
    firstDate,
    rule,
    date,
    changes,
    complete,
    status,
    stale,
    onRetry,
    now,
    notice,
    onDismissNotice,
    onSave,
    onChangeDate,
    onClose,
}: HistoryDaySheetProps) {
    const insets = useSafeAreaInsets();
    const { width, height } = useWindowDimensions();
    const window = dayWindow(rule, date);
    const saved = dayActions(changes, window);
    // In edit mode, the changes stay in a draft. `saved` holds the actions from when the edit started.
    // After a save fails, the draft stays as it is. The server can have that save, so only the same
    // request can go again: the server then applies it once.
    const [edit, setEdit] = useState<{ saved: HistoryAction[]; draft: HistoryAction[]; failed?: boolean } | null>(null);
    const [saving, setSaving] = useState(false);
    // The actions of the last save of a day. They show until the server sends the changes again.
    const [savedDraft, setSavedDraft] = useState<{ date: HistoryDate; actions: HistoryAction[] } | null>(null);
    // The action whose amount or time the user changes.
    const [edited, setEdited] = useState<HistoryAction | null>(null);
    const newKey = useRef(0);
    const scroll = useRef<ScrollView>(null);
    const positioned = useRef(false);

    const byTime = (list: HistoryAction[]) => [...list].sort((a, b) => a.at - b.at);
    // A shared counter shows who made each action. A personal counter shows no names.
    const nameOf = ({ userId, username, reset }: HistoryAction) =>
        userId === undefined || reset === 'SCHEDULED'
            ? null
            : userId === viewerId
              ? 'You'
              : userId === null
                ? 'Former member'
                : (username ?? 'Member');
    // A tap that waits to sync has no place on the server to change. In a shared counter, a member
    // changes only their own actions, and the owner changes each action. A reset of the rule does not change.
    const fixed = (action: HistoryAction) =>
        action.pending ||
        action.reset === 'SCHEDULED' ||
        (action.userId !== undefined && action.userId !== viewerId && counter.userId !== viewerId);
    // The page makes a new date object for each day that it opens, so the parts of the dates compare.
    const unconfirmed =
        savedDraft?.date.year === date.year && savedDraft.date.month === date.month && savedDraft.date.day === date.day
            ? savedDraft.actions
            : null;
    const actions = edit ? byTime(edit.draft) : (unconfirmed ?? saved);
    const hours = dayHours(window)
        .map((hour) => ({ hour, actions: actions.filter((action) => action.at >= hour && action.at < hour + HOUR) }))
        // In edit mode, the hours with no action go away, and the actions move together.
        .filter((row) => !edit || row.actions.length);
    const isToday = now >= window.start && now < window.end;
    // After a save, the actions have no ids from the server until the changes load again.
    const locked = saving || Boolean(edit?.failed) || stale || unconfirmed !== null;
    // After a failed save, a day that does not load again shows the failure, not its old actions.
    const unknown = !complete || (stale && !edit && status === 'failed');
    // The sheet opens at the first action, or at the current hour of today.
    const firstHour = actions.find((action) => action.reset !== 'SCHEDULED')?.at ?? (isToday ? now : null);

    // New changes from the server replace the actions of the last save. A request with no answer
    // gives the changes from before the save, so the actions of the save stay.
    const [seen, setSeen] = useState(changes);
    if (seen !== changes) {
        setSeen(changes);
        if (status === 'loaded') setSavedDraft(null);
    }

    async function save(next: { saved: HistoryAction[]; draft: HistoryAction[] }) {
        const edits = historyEdits(next.saved, next.draft);
        if (!edits) return true;
        setSaving(true);
        const done = await onSave(edits);
        setSaving(false);
        if (done) setSavedDraft({ date, actions: byTime(next.draft) });
        return done;
    }

    // The timeline returns to its first action when the edit ends.
    function endEdit() {
        positioned.current = false;
        setEdit(null);
    }

    async function finishEdit() {
        if (!edit || saving) return;
        if (await save(edit)) endEdit();
        else setEdit({ ...edit, failed: true });
    }

    function dismiss() {
        if (saving) return;
        setEdited(null);
        positioned.current = false;
        onClose();
        // A sheet that slides down saves the draft. The draft stays until the save succeeds:
        // after a save that failed, the page opens the sheet again.
        if (edit) void save(edit).then((done) => setEdit(done ? null : { ...edit, failed: true }));
    }

    // Opens the editor with a new action. The draft gets the action when the user saves the editor.
    // A new action of today has the time of the tap. On an earlier day it starts at noon.
    // The day of the sheet can end while the sheet is open. Then it is an earlier day.
    function addAction(tappedAt: number) {
        const inDay = tappedAt >= window.start && tappedAt < window.end;
        const at = inDay ? Math.floor(tappedAt / MINUTE) * MINUTE : instantInDay(window, 12 * 60);
        newKey.current += 1;
        setEdited({
            key: `new-${newKey.current}`,
            ids: [],
            amount: counter.increment ?? 1,
            at,
            pending: false,
            ...(counter.type === 'SHARED' && { userId: viewerId }),
        });
    }

    // Without edit mode, a change saves at once.
    function change(next: (list: HistoryAction[]) => HistoryAction[]) {
        if (edit) setEdit({ ...edit, draft: next(edit.draft) });
        else void save({ saved, draft: next(saved) });
    }

    function setAction(action: HistoryAction, values: { amount: number; at: number }) {
        setEdited(null);
        if (!actions.some((item) => item.key === action.key)) {
            change((list) => [...list, { ...action, ...values }]);
            return;
        }
        if (values.amount === action.amount && values.at === action.at) return;
        change((list) => list.map((item) => (item.key === action.key ? { ...item, ...values } : item)));
    }

    function removeAction(action: HistoryAction) {
        // A screen reader can ask for this on an action that does not change.
        if (locked || fixed(action)) return;
        hapticFeedback();
        change((list) => list.filter((item) => item.key !== action.key));
    }

    // The timeline follows the finger. Then it moves out, and the timeline of the new day moves in.
    const slide = useSharedValue(0);
    const slideStyle = useAnimatedStyle(() => ({ transform: [{ translateX: slide.get() }] }));
    // The side from which the next timeline moves in: 1 is the right side.
    const arrival = useRef(0);
    // No day is after today.
    const hasNextDay = dayWindow(rule, addDays(date, 1)).start <= now;
    const hasPreviousDay = !firstDate || dayWindow(rule, addDays(date, -1)).start >= dayWindow(rule, firstDate).start;
    const canChangeDay = !edit && !saving && !edited;

    function changeDay(days: number) {
        if (!canChangeDay || (days > 0 && !hasNextDay) || (days < 0 && !hasPreviousDay)) return;
        arrival.current = days;
        positioned.current = false;
        onChangeDate(addDays(date, days));
    }

    useEffect(() => {
        if (!arrival.current) return;
        // A day with actions goes to its first action when its rows get their places.
        if (firstHour === null) scroll.current?.scrollTo({ y: 0, animated: false });
        slide.set(arrival.current * width);
        slide.set(withTiming(0, { duration: 220, reduceMotion: ReduceMotion.System }));
        arrival.current = 0;
        // Only a new date moves the timeline in.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [date]);

    const daySwipe = usePanGesture({
        enabled: canChangeDay,
        // A swipe to the left on an action shows its remove button first.
        activeOffsetX: [-20, 20],
        failOffsetY: [-12, 12],
        enableTrackpadTwoFingerGesture: true,
        onUpdate: ({ translationX }) => {
            'worklet';
            // The timeline moves only a little when no day is on that side.
            const blocked = translationX < 0 ? !hasNextDay : !hasPreviousDay;
            slide.set(blocked ? translationX / 5 : translationX);
        },
        onDeactivate: ({ canceled, translationX, velocityX }) => {
            'worklet';
            const days = translationX < 0 ? 1 : -1;
            const far = Math.abs(translationX) > width / 4 || velocityX * -days > 600;
            if (canceled || !far || (days > 0 ? !hasNextDay : !hasPreviousDay)) {
                slide.set(withTiming(0, { duration: 200 }));
                return;
            }
            slide.set(withTiming(-days * width, { duration: 160 }, () => scheduleOnRN(changeDay, days)));
        },
    });

    return (
        <CounterSheet
            visible={visible}
            loading={saving}
            onDismiss={dismiss}
            // The space at the bottom is inside the sheet content, so the time editor can cover it.
            footer={<View />}
            startHeight={START_HEIGHT}
            testID='history-day-sheet'
        >
            {/* In a browser, the sheet takes the height of its content. This height is its start height on iOS. */}
            <GestureDetector gesture={daySwipe} touchAction='pan-y'>
                <View style={[styles.sheet, Platform.OS === 'web' && { height: height * START_HEIGHT }]}>
                    <View style={styles.header}>
                        {/* The sheet has no button that closes it. The user pulls it down, or taps outside it. */}
                        <View style={styles.headerSide}>
                            {edit && (
                                <ToolbarButton
                                    label='Cancel changes'
                                    icon='close'
                                    disabled={saving}
                                    onPress={endEdit}
                                    testID='history-edit-cancel'
                                />
                            )}
                        </View>
                        <Text
                            accessibilityRole='header'
                            aria-level={2}
                            // A screen reader cannot swipe the timeline. It gets the two days as actions.
                            // No day action shows while the day cannot change, for example in an edit.
                            accessibilityActions={
                                canChangeDay
                                    ? [
                                          ...(hasPreviousDay ? [{ name: 'previous', label: 'Previous day' }] : []),
                                          ...(hasNextDay ? [{ name: 'next', label: 'Next day' }] : []),
                                      ]
                                    : []
                            }
                            onAccessibilityAction={({ nativeEvent }) =>
                                changeDay(nativeEvent.actionName === 'next' ? 1 : -1)
                            }
                            numberOfLines={1}
                            style={styles.heading}
                        >
                            {new Date(date.year, date.month - 1, date.day, 12).toLocaleDateString(undefined, {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                            })}
                        </Text>
                        <View style={[styles.headerSide, styles.headerEnd]}>
                            {edit ? (
                                <ToolbarButton
                                    label={saving ? 'Saving changes' : 'Save changes'}
                                    icon='check'
                                    disabled={saving}
                                    onPress={() => void finishEdit()}
                                    testID='history-edit-done'
                                />
                            ) : (
                                // A day that did not load has no actions to edit.
                                complete && (
                                    <ToolbarButton
                                        label='Edit actions'
                                        icon='edit'
                                        disabled={locked}
                                        onPress={() => {
                                            setEdit({ saved, draft: saved });
                                            scroll.current?.scrollTo({ y: 0, animated: false });
                                        }}
                                        testID='history-edit'
                                    />
                                )
                            )}
                        </View>
                    </View>

                    <Animated.View style={[styles.slide, slideStyle]}>
                        {unknown && (
                            <View style={styles.unknown}>
                                {status === 'failed' ? (
                                    <>
                                        <Text style={styles.unknownText}>{REQUEST_FAILED_MESSAGE}</Text>
                                        <Pressable
                                            accessibilityRole='button'
                                            onPress={onRetry}
                                            style={styles.retry}
                                            testID='history-day-retry'
                                        >
                                            <Text style={styles.retryText}>Try again</Text>
                                        </Pressable>
                                    </>
                                ) : (
                                    <ActivityIndicator color={colors.link} testID='history-day-loading' />
                                )}
                            </View>
                        )}
                        {!unknown && (
                            <ScrollView
                                ref={scroll}
                                contentContainerStyle={[styles.timeline, { paddingBottom: 96 + insets.bottom }]}
                                testID='history-day-scroll'
                            >
                                {/* The rows of a sheet that opens do not fade in. */}
                                <LayoutAnimationConfig skipEntering>
                                    {hours.map(({ hour, actions: inHour }) => (
                                        <Animated.View
                                            key={hour}
                                            entering={rowEntering}
                                            exiting={rowExiting}
                                            layout={rowLayout}
                                            onLayout={(event) => {
                                                if (positioned.current || firstHour === null || firstHour < hour)
                                                    return;
                                                if (firstHour >= hour + HOUR) return;
                                                positioned.current = true;
                                                // The label of the hour is above the line of its row.
                                                scroll.current?.scrollTo({
                                                    y: Math.max(0, event.nativeEvent.layout.y - HOUR_LABEL_SPACE),
                                                    animated: false,
                                                });
                                            }}
                                            style={styles.hour}
                                        >
                                            <Text style={styles.hourLabel}>{hourText(hour)}</Text>
                                            <View style={styles.hourActions}>
                                                {inHour.map((action) => {
                                                    const index = actions.indexOf(action);
                                                    const name = nameOf(action);
                                                    const value = action.reset ? 'Reset' : amountText(action.amount);
                                                    const label = `${name ? `${name}, ` : ''}${value} at ${timeText(action.at)}`;
                                                    const remove = {
                                                        accessibilityActions:
                                                            locked || fixed(action)
                                                                ? []
                                                                : [{ name: 'remove', label: 'Remove' }],
                                                        onAccessibilityAction: () => removeAction(action),
                                                    };
                                                    const content = (
                                                        <>
                                                            <Text
                                                                style={[
                                                                    styles.amount,
                                                                    action.reset && styles.resetText,
                                                                ]}
                                                            >
                                                                {value}
                                                            </Text>
                                                            {name && (
                                                                <Text
                                                                    numberOfLines={1}
                                                                    style={styles.name}
                                                                    testID={`history-action-${index}-name`}
                                                                >
                                                                    {name}
                                                                </Text>
                                                            )}
                                                            <Text style={styles.time}>{timeText(action.at)}</Text>
                                                        </>
                                                    );
                                                    return (
                                                        <Animated.View
                                                            key={action.key}
                                                            entering={rowEntering}
                                                            exiting={rowExiting}
                                                            layout={rowLayout}
                                                            testID={`history-action-${index}`}
                                                        >
                                                            <SwipeToRemove
                                                                label={`Remove ${label}`}
                                                                disabled={locked || fixed(action)}
                                                                onRemove={() => removeAction(action)}
                                                                button={
                                                                    <View style={styles.removeIcon}>
                                                                        <Svg
                                                                            aria-hidden
                                                                            width={16}
                                                                            height={16}
                                                                            viewBox='0 0 24 24'
                                                                        >
                                                                            <Path
                                                                                d='M5 12h14'
                                                                                stroke={colors.onPrimary}
                                                                                strokeWidth={3}
                                                                                strokeLinecap='round'
                                                                            />
                                                                        </Svg>
                                                                    </View>
                                                                }
                                                                buttonStyle={styles.remove}
                                                                testID={`history-action-${index}-remove`}
                                                            >
                                                                <View
                                                                    style={[
                                                                        styles.action,
                                                                        action.reset && styles.reset,
                                                                    ]}
                                                                >
                                                                    {action.reset ? (
                                                                        // A reset has nothing to change, so it is no button.
                                                                        <View
                                                                            accessible
                                                                            accessibilityLabel={label}
                                                                            {...remove}
                                                                            style={[
                                                                                styles.actionBody,
                                                                                styles.resetBody,
                                                                            ]}
                                                                        >
                                                                            {content}
                                                                        </View>
                                                                    ) : (
                                                                        // A swipe on this button does not press it.
                                                                        <SwipePressable
                                                                            accessibilityRole='button'
                                                                            accessibilityLabel={`Change ${label}`}
                                                                            {...remove}
                                                                            disabled={locked || fixed(action)}
                                                                            // A screen reader says that the action does not change.
                                                                            aria-disabled={locked || fixed(action)}
                                                                            onPress={() => {
                                                                                hapticFeedback();
                                                                                setEdited(action);
                                                                            }}
                                                                            style={({ pressed }) => [
                                                                                styles.actionBody,
                                                                                pressed && styles.pressed,
                                                                            ]}
                                                                            testID={`history-action-${index}-time`}
                                                                        >
                                                                            {content}
                                                                        </SwipePressable>
                                                                    )}
                                                                </View>
                                                            </SwipeToRemove>
                                                        </Animated.View>
                                                    );
                                                })}
                                            </View>
                                        </Animated.View>
                                    ))}
                                </LayoutAnimationConfig>
                            </ScrollView>
                        )}
                    </Animated.View>

                    {edit && (
                        <Animated.View
                            entering={rowEntering}
                            exiting={rowExiting}
                            pointerEvents='box-none'
                            style={[styles.addSlot, { bottom: Math.max(16, insets.bottom) + 8 }]}
                        >
                            <Pressable
                                accessibilityRole='button'
                                accessibilityLabel='Add an action'
                                disabled={locked}
                                onPress={() => {
                                    hapticFeedback();
                                    addAction(Date.now());
                                }}
                                style={({ pressed }) => [styles.add, pressed && styles.addPressed]}
                                testID='history-add'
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
                        </Animated.View>
                    )}

                    {edited && (
                        <ActionEditor
                            action={edited}
                            increment={counter.increment ?? 1}
                            window={window}
                            bottomSpace={Platform.OS === 'ios' ? insets.bottom : 0}
                            onCancel={() => setEdited(null)}
                            onSave={(values) => setAction(edited, values)}
                        />
                    )}
                    <Snackbar message={notice} onDismiss={onDismissNotice} />
                </View>
            </GestureDetector>
        </CounterSheet>
    );
}

type ActionEditorProps = {
    action: HistoryAction;
    // One tap on a stepper button changes the amount by this number.
    increment: number;
    window: { start: number; end: number };
    // The space below the sheet content that the dim layer must cover too.
    bottomSpace: number;
    onCancel: () => void;
    onSave: (values: { amount: number; at: number }) => void;
};

// The amount and the time of one action. It covers the sheet, because a second window cannot open above a sheet on iOS.
function ActionEditor({ action, increment, window, bottomSpace, onCancel, onSave }: ActionEditorProps) {
    const [amount, setAmount] = useState(action.amount);
    const [minute, setMinute] = useState(() => minuteOfDay(action.at));
    const [now] = useState(() => Date.now());
    const at = instantInDay(window, minute);
    // A day that starts at midnight and has not ended: the picker stops at the time now.
    const untilNow = now < window.end && minuteOfDay(window.start) === 0;

    return (
        <Animated.View
            accessibilityViewIsModal
            entering={FadeIn.duration(150).reduceMotion(ReduceMotion.System)}
            exiting={rowExiting}
            style={[styles.editor, { bottom: -bottomSpace, paddingBottom: 20 + bottomSpace }]}
            testID='history-time-editor'
        >
            <Pressable
                accessible={false}
                tabIndex={-1}
                onPress={onCancel}
                style={StyleSheet.absoluteFill}
                testID='history-time-backdrop'
            />
            <View style={styles.editorCard}>
                <View style={styles.editorHeader}>
                    <ToolbarButton
                        label='Cancel the change'
                        icon='close'
                        onPress={onCancel}
                        testID='history-time-cancel'
                    />
                    <ToolbarButton
                        label='Save the change'
                        icon='check'
                        // No action is in the future.
                        disabled={at > now}
                        onPress={() => onSave({ amount, at })}
                        testID='history-time-save'
                    />
                </View>
                <View style={styles.editorPicker}>
                    <TimePicker
                        label='Time of the action'
                        minute={minute}
                        maxMinute={untilNow ? minuteOfDay(now) : undefined}
                        wheel
                        onChange={setMinute}
                        testID='history-time'
                    />
                </View>
                <CounterStepper
                    value={amount}
                    increment={increment}
                    label='the amount'
                    testID='history-amount'
                    onIncrement={(step) => {
                        const next = addCounterAmount(amount, step);
                        // An action of zero does not show, so the amount goes across zero.
                        const shown = next === 0 ? addCounterAmount(next, step) : next;
                        setAmount(shown);
                        // iOS does not read a live region, so VoiceOver gets the new amount from here.
                        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(amountText(shown));
                    }}
                    onEditValue={() => {}}
                >
                    <Text
                        accessibilityLiveRegion='polite'
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.3}
                        style={counterNumberStyle}
                        testID='history-amount-value'
                    >
                        {amountText(amount)}
                    </Text>
                </CounterStepper>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    sheet: {
        ...(Platform.OS === 'web' ? { flexShrink: 1 } : { flex: 1 }),
        backgroundColor: colors.surface,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 12,
    },
    // The two sides have the same width, so the date is in the center.
    headerSide: { width: 48, minHeight: 48, justifyContent: 'center', alignItems: 'flex-start' },
    headerEnd: { alignItems: 'flex-end' },
    heading: {
        flex: 1,
        color: colors.text,
        fontFamily: fonts.display,
        fontSize: 22,
        fontWeight: '800',
        textAlign: 'center',
    },
    timeline: { paddingTop: HOUR_LABEL_SPACE, paddingRight: 16, paddingLeft: 16 },
    hour: { flexDirection: 'row', gap: 10 },
    // The label is on the line of its hour, as in the system calendar.
    hourLabel: {
        width: 44,
        marginTop: -8,
        color: colors.muted,
        fontSize: 11,
        lineHeight: 16,
        textAlign: 'right',
        fontVariant: ['tabular-nums'],
    },
    hourActions: {
        flex: 1,
        minHeight: 52,
        gap: 6,
        paddingTop: 6,
        paddingBottom: 6,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    action: {
        flex: 1,
        minHeight: 44,
        paddingLeft: 12,
        backgroundColor: colors.infoSurface,
        borderLeftWidth: 4,
        borderLeftColor: colors.link,
        borderRadius: 8,
        overflow: 'hidden',
    },
    actionBody: {
        flex: 1,
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingRight: 12,
    },
    // A reset is a lower, gray row.
    reset: { minHeight: 32, backgroundColor: colors.systemFill, borderLeftColor: colors.border },
    resetBody: { minHeight: 32 },
    resetText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
    amount: { color: colors.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
    // The name takes the space between the amount and the time.
    name: { flex: 1, color: colors.muted, fontSize: 14 },
    time: { color: colors.muted, fontSize: 14, fontVariant: ['tabular-nums'] },
    slide: { flex: 1 },
    // The place of the timeline while the changes of the day are not known.
    unknown: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 24 },
    unknownText: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center' },
    retry: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
    retryText: { color: colors.link, fontSize: 15, fontWeight: '600' },
    // The button is as high as the action. The red circle is in its center.
    remove: { width: 48, alignItems: 'flex-end', justifyContent: 'center' },
    removeIcon: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.dangerButton,
    },
    pressed: { opacity: 0.6 },
    addSlot: { position: 'absolute', right: 20 },
    add: {
        width: 52,
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primary,
        borderRadius: 26,
    },
    addPressed: { backgroundColor: colors.primaryPressed },
    editor: {
        ...StyleSheet.absoluteFill,
        top: -SHEET_TOP_SPACE,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        backgroundColor: colors.overlay,
    },
    editorCard: {
        width: '100%',
        maxWidth: 400,
        gap: 8,
        padding: 16,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.divider,
        borderRadius: 16,
    },
    editorHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    editorPicker: { alignItems: 'center', paddingVertical: 8 },
});
