import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
    FadeIn,
    FadeOut,
    LayoutAnimationConfig,
    LinearTransition,
    ReduceMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Text } from '../shared/text';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';
import { hapticFeedback } from '../../infra/feedback/haptics';
import {
    amountText,
    dayActions,
    dayHours,
    dayWindow,
    historyEdits,
    instantInDay,
    minuteOfDay,
} from '../../utils/counter-history';
import { Snackbar } from '../shared/snackbar';
import { TimePicker } from '../shared/time-picker';
import { ToolbarButton } from '../shared/toolbar-button';
import { CounterSheet } from '../counters/counter-sheet';

import type { ClientCounter, EditCounterChangesRequest } from '@tally/core/client';
import type { DayRule, HistoryAction, HistoryChange, HistoryDate } from '../../utils/counter-history';

type HistoryDaySheetProps = {
    visible: boolean;
    counter: ClientCounter;
    rule: DayRule;
    date: HistoryDate;
    changes: readonly HistoryChange[];
    // The time at which the sheet opened.
    now: number;
    // A message about a save that failed.
    notice: string;
    onDismissNotice: () => void;
    // Saves the edits. False when the save failed.
    onSave: (edits: EditCounterChangesRequest) => Promise<boolean>;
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
// Android has no time picker yet. Its actions keep their times.
const hasTimePicker = Platform.OS !== 'android';

// As the counter cards do when a reorder starts, the rows fade and slide together.
const rowLayout = LinearTransition.duration(280).reduceMotion(ReduceMotion.System);
const rowEntering = FadeIn.duration(180).delay(80).reduceMotion(ReduceMotion.System);
const rowExiting = FadeOut.duration(120).reduceMotion(ReduceMotion.System);

const hourText = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric' });
const timeText = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function HistoryDaySheet({
    visible,
    counter,
    rule,
    date,
    changes,
    now,
    notice,
    onDismissNotice,
    onSave,
    onClose,
}: HistoryDaySheetProps) {
    const insets = useSafeAreaInsets();
    const { height } = useWindowDimensions();
    const window = dayWindow(rule, date);
    const saved = dayActions(changes, window);
    // In edit mode, the changes stay in a draft. `saved` holds the actions from when the edit started.
    const [edit, setEdit] = useState<{ saved: HistoryAction[]; draft: HistoryAction[] } | null>(null);
    const [saving, setSaving] = useState(false);
    // The actions of the last save of a day. They show until the server sends the changes again.
    const [savedDraft, setSavedDraft] = useState<{ date: HistoryDate; actions: HistoryAction[] } | null>(null);
    // The action whose time the user changes.
    const [timed, setTimed] = useState<HistoryAction | null>(null);
    const newKey = useRef(0);
    const scroll = useRef<ScrollView>(null);
    const positioned = useRef(false);

    const byTime = (list: HistoryAction[]) => [...list].sort((a, b) => a.at - b.at);
    const actions = edit ? byTime(edit.draft) : savedDraft?.date === date ? savedDraft.actions : saved;
    const hours = dayHours(window)
        .map((hour) => ({ hour, actions: actions.filter((action) => action.at >= hour && action.at < hour + HOUR) }))
        // In edit mode, the hours with no action go away, and the actions move together.
        .filter((row) => !edit || row.actions.length);
    const isToday = now >= window.start && now < window.end;
    // The sheet opens at the first action, or at the current hour of today.
    const firstHour = actions.length ? actions[0].at : isToday ? now : null;

    // New changes from the server replace the actions of the last save.
    const [seen, setSeen] = useState(changes);
    if (seen !== changes) {
        setSeen(changes);
        setSavedDraft(null);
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
    }

    function dismiss() {
        if (saving) return;
        // A sheet that slides down saves the draft.
        if (edit) void save(edit);
        setEdit(null);
        setTimed(null);
        positioned.current = false;
        onClose();
    }

    // A new action of today has the time of the tap. On an earlier day it starts at noon.
    function addAction(tappedAt: number) {
        if (!edit) return;
        const at = isToday ? Math.floor(tappedAt / MINUTE) * MINUTE : instantInDay(window, 12 * 60);
        newKey.current += 1;
        const action = { key: `new-${newKey.current}`, ids: [], amount: counter.increment ?? 1, at, pending: false };
        setEdit({ ...edit, draft: [...edit.draft, action] });
    }

    async function setTime(action: HistoryAction, at: number) {
        setTimed(null);
        if (at === action.at) return;
        if (edit) {
            setEdit({
                ...edit,
                draft: edit.draft.map((item) => (item.key === action.key ? { ...item, at } : item)),
            });
            return;
        }
        // Without edit mode, a new time saves at once.
        await save({ saved, draft: saved.map((item) => (item.key === action.key ? { ...item, at } : item)) });
    }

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
                    <Text accessibilityRole='header' aria-level={2} numberOfLines={1} style={styles.heading}>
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
                            <ToolbarButton
                                label='Edit actions'
                                icon='edit'
                                disabled={saving}
                                onPress={() => {
                                    setEdit({ saved, draft: saved });
                                    scroll.current?.scrollTo({ y: 0, animated: false });
                                }}
                                testID='history-edit'
                            />
                        )}
                    </View>
                </View>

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
                                    if (positioned.current || firstHour === null || firstHour < hour) return;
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
                                        const label = `${amountText(action.amount)} at ${timeText(action.at)}`;
                                        return (
                                            <Animated.View
                                                key={action.key}
                                                entering={rowEntering}
                                                exiting={rowExiting}
                                                layout={rowLayout}
                                                style={styles.actionRow}
                                                testID={`history-action-${index}`}
                                            >
                                                <Animated.View layout={rowLayout} style={styles.action}>
                                                    <Pressable
                                                        accessibilityRole='button'
                                                        accessibilityLabel={`Change the time of ${label}`}
                                                        // A tap that waits to sync has no place on the server to change.
                                                        disabled={saving || action.pending || !hasTimePicker}
                                                        onPress={() => {
                                                            hapticFeedback();
                                                            setTimed(action);
                                                        }}
                                                        style={({ pressed }) => [
                                                            styles.actionBody,
                                                            pressed && styles.pressed,
                                                        ]}
                                                        testID={`history-action-${index}-time`}
                                                    >
                                                        <Text style={styles.amount}>{amountText(action.amount)}</Text>
                                                        <Text style={styles.time}>{timeText(action.at)}</Text>
                                                    </Pressable>
                                                </Animated.View>
                                                {/* In edit mode, the remove button is at the right of the action. A tap that waits to sync keeps the place empty. */}
                                                {edit && (
                                                    <Animated.View
                                                        entering={rowEntering}
                                                        exiting={rowExiting}
                                                        style={styles.removeSlot}
                                                    >
                                                        {!action.pending && (
                                                            <Pressable
                                                                accessibilityRole='button'
                                                                accessibilityLabel={`Remove ${label}`}
                                                                disabled={saving}
                                                                hitSlop={8}
                                                                onPress={() => {
                                                                    hapticFeedback();
                                                                    setEdit({
                                                                        ...edit,
                                                                        draft: edit.draft.filter(
                                                                            (item) => item.key !== action.key,
                                                                        ),
                                                                    });
                                                                }}
                                                                style={({ pressed }) => [
                                                                    styles.remove,
                                                                    pressed && styles.pressed,
                                                                ]}
                                                                testID={`history-action-${index}-remove`}
                                                            >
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
                                                            </Pressable>
                                                        )}
                                                    </Animated.View>
                                                )}
                                            </Animated.View>
                                        );
                                    })}
                                </View>
                            </Animated.View>
                        ))}
                    </LayoutAnimationConfig>
                </ScrollView>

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
                            disabled={saving}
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

                {timed && (
                    <TimeEditor
                        action={timed}
                        window={window}
                        bottomSpace={Platform.OS === 'ios' ? insets.bottom : 0}
                        onCancel={() => setTimed(null)}
                        onSave={(at) => void setTime(timed, at)}
                    />
                )}
                <Snackbar message={notice} onDismiss={onDismissNotice} />
            </View>
        </CounterSheet>
    );
}

type TimeEditorProps = {
    action: HistoryAction;
    window: { start: number; end: number };
    // The space below the sheet content that the dim layer must cover too.
    bottomSpace: number;
    onCancel: () => void;
    onSave: (at: number) => void;
};

// The time of one action. It covers the sheet, because a second window cannot open above a sheet on iOS.
function TimeEditor({ action, window, bottomSpace, onCancel, onSave }: TimeEditorProps) {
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
                        label='Cancel the time change'
                        icon='close'
                        onPress={onCancel}
                        testID='history-time-cancel'
                    />
                    <Text accessibilityRole='header' aria-level={3} style={styles.editorTitle}>
                        {amountText(action.amount)}
                    </Text>
                    <ToolbarButton
                        label='Save the time'
                        icon='check'
                        // No action is in the future.
                        disabled={at > now}
                        onPress={() => onSave(at)}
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
    actionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
    amount: { color: colors.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
    time: { color: colors.muted, fontSize: 14, fontVariant: ['tabular-nums'] },
    removeSlot: { width: 28, height: 28 },
    remove: {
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
    editorHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    editorTitle: {
        flex: 1,
        color: colors.text,
        fontFamily: fonts.display,
        fontSize: 24,
        fontWeight: '600',
        textAlign: 'center',
    },
    editorPicker: { alignItems: 'center', paddingVertical: 8 },
});
