import { StyleSheet, View, type ViewProps } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SwipeToRemove } from '../shared/swipe-to-remove';
import { Text } from '../shared/text';
import { colors } from '../../theme/colors';
import { FONT_SCALE, fonts } from '../../theme/fonts';

import type { ReactElement, ReactNode } from 'react';

export type CounterMembersListProps = { children: ReactNode; height: number };
export type CounterMembersListRowProps = {
    children: ReactElement<ViewProps>;
    username: string;
    disabled: boolean;
    onRemove?: () => void;
    height: number;
    testID: string;
};

export function getCounterMemberRowHeight() {
    return Math.max(64, Math.ceil(24 * FONT_SCALE) + 32);
}

export function CounterMembersList({ children }: CounterMembersListProps) {
    return <GestureHandlerRootView style={{ flex: 0 }}>{children}</GestureHandlerRootView>;
}

export function CounterMembersListRow(props: CounterMembersListRowProps) {
    return props.onRemove ? <RemovableParticipant {...props} /> : props.children;
}

function RemovableParticipant({ children, username, disabled, onRemove, testID }: CounterMembersListRowProps) {
    return (
        <SwipeToRemove
            label={`Remove ${username}`}
            disabled={disabled}
            // The participant stays until the user confirms.
            onRemove={(close) => {
                close();
                onRemove?.();
            }}
            button={<Text style={styles.removeText}>Remove</Text>}
            buttonStyle={styles.removeButton}
            surfaceStyle={styles.rowSurface}
            testID={testID}
        >
            <View
                accessible
                accessibilityActions={disabled ? [] : [{ name: 'remove', label: 'Remove participant' }]}
                onAccessibilityAction={({ nativeEvent }) => {
                    if (nativeEvent.actionName === 'remove' && !disabled) onRemove?.();
                }}
            >
                {children}
            </View>
        </SwipeToRemove>
    );
}

const styles = StyleSheet.create({
    rowSurface: { backgroundColor: colors.surface },
    removeButton: {
        backgroundColor: colors.dangerButton,
        borderRadius: 999,
        minWidth: 88,
        minHeight: 48,
        marginHorizontal: 8,
        marginVertical: 8,
        paddingHorizontal: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    removeText: { color: colors.onPrimary, fontFamily: fonts.display, fontSize: 16, fontWeight: '600' },
});
