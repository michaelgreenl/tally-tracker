import { createContext, useContext, useEffect } from 'react';
import {
    AccessibilityInfo,
    Platform,
    StyleSheet,
    Text as NativeText,
    TextInput as NativeTextInput,
} from 'react-native';

import { FONT_SCALE } from '../../theme/fonts';

import type { ComponentProps, Ref } from 'react';
import type { StyleProp, TextStyle } from 'react-native';

// App text has one fixed size. It ignores the system text size, so each layout has one shape.
// Styles hold the design size. `allowFontScaling={false}` keeps the design size.
const Nested = createContext(false);

// VoiceOver reads `message`. iOS gives the alert role and live regions no announcement.
export function announce(message: string) {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
}

function fixedSize(style: StyleProp<TextStyle>, fallback?: number): StyleProp<TextStyle> {
    if (FONT_SCALE === 1) return style;
    const flat = StyleSheet.flatten(style) ?? {};
    const fontSize = flat.fontSize ?? fallback;
    return {
        ...flat,
        ...(fontSize !== undefined && { fontSize: fontSize * FONT_SCALE }),
        ...(flat.lineHeight !== undefined && { lineHeight: flat.lineHeight * FONT_SCALE }),
    };
}

export function Text({ allowFontScaling, style, ...props }: ComponentProps<typeof NativeText>) {
    // Text inside text takes the size of its parent.
    const nested = useContext(Nested);
    // iOS gives the alert role no announcement, so VoiceOver gets the text of an alert from here.
    const alert = props.accessibilityRole === 'alert' && typeof props.children === 'string' ? props.children : '';
    useEffect(() => {
        if (alert) announce(alert);
    }, [alert]);
    return (
        <Nested value={true}>
            <NativeText
                {...props}
                allowFontScaling={false}
                style={allowFontScaling === false ? style : fixedSize(style, nested ? undefined : 14)}
            />
        </Nested>
    );
}

export function TextInput({
    allowFontScaling,
    style,
    ...props
}: ComponentProps<typeof NativeTextInput> & { ref?: Ref<NativeTextInput> }) {
    return (
        <NativeTextInput
            {...props}
            allowFontScaling={false}
            style={allowFontScaling === false ? style : fixedSize(style)}
        />
    );
}
// The type of a ref to the input, as in React Native.
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type TextInput = NativeTextInput;
