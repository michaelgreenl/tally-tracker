import { type ReactNode, useRef, useState } from 'react';
import { Platform, Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { hapticFeedback } from '../../infra/feedback/haptics';

type SwipeToRemoveProps = {
    children: ReactNode;
    // What a screen reader says for the remove button.
    label: string;
    disabled?: boolean;
    // `close` hides the remove button of a row that stays. A row that goes away must not call it:
    // in a browser, a row that closes after it went away stops the page with an error.
    onRemove: (close: () => void) => void;
    // The content and the look of the remove button.
    button: ReactNode;
    buttonStyle: StyleProp<ViewStyle>;
    // The fill behind the row while it moves.
    surfaceStyle?: StyleProp<ViewStyle>;
    testID: string;
};

// Closes the row that shows its remove button. As in a system list, only one row is open.
let closeOpenRow: (() => void) | null = null;

// A row that moves to the left. A short swipe shows the remove button. A long swipe removes the row.
// The row must be in a GestureHandlerRootView.
export function SwipeToRemove({
    children,
    label,
    disabled,
    onRemove,
    button,
    buttonStyle,
    surfaceStyle,
    testID,
}: SwipeToRemoveProps) {
    const swipeable = useRef<SwipeableMethods>(null);
    const rowWidth = useRef(0);
    const [open, setOpen] = useState(false);
    // After the row goes away, the ref is empty and this does nothing.
    const [close] = useState(() => () => swipeable.current?.close());
    const remove = () => {
        if (!disabled) onRemove(close);
    };
    const fullSwipe = usePanGesture({
        enabled: !disabled,
        runOnJS: true,
        activeOffsetX: -10,
        failOffsetY: [-10, 10],
        onDeactivate: ({ canceled, translationX }) => {
            if (!canceled && rowWidth.current > 0 && translationX < -rowWidth.current * 0.7) remove();
        },
    });
    return (
        <GestureDetector gesture={fullSwipe} touchAction='pan-y'>
            <View
                collapsable={false}
                onLayout={({ nativeEvent }) => {
                    rowWidth.current = nativeEvent.layout.width;
                }}
            >
                <Swipeable
                    ref={swipeable}
                    enabled={!disabled}
                    simultaneousWith={fullSwipe}
                    // A closed row does not take a swipe to the right. A gesture around the row can use it.
                    dragOffsetFromLeft={open ? undefined : 10_000}
                    overshootLeft={false}
                    overshootRight
                    enableTrackpadTwoFingerGesture
                    onSwipeableWillOpen={() => {
                        if (closeOpenRow !== close) closeOpenRow?.();
                        closeOpenRow = close;
                        setOpen(true);
                        hapticFeedback();
                    }}
                    onSwipeableClose={() => setOpen(false)}
                    childrenContainerStyle={surfaceStyle}
                    renderRightActions={() => (
                        <Pressable
                            accessibilityRole='button'
                            accessibilityLabel={label}
                            accessibilityElementsHidden={Platform.OS !== 'web' && !open}
                            importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
                            disabled={disabled}
                            onFocus={() => swipeable.current?.openRight()}
                            onPress={remove}
                            style={({ pressed }) => [buttonStyle, pressed && styles.pressed]}
                            testID={testID}
                        >
                            {button}
                        </Pressable>
                    )}
                >
                    {children}
                </Swipeable>
            </View>
        </GestureDetector>
    );
}

const styles = StyleSheet.create({ pressed: { opacity: 0.7 } });
