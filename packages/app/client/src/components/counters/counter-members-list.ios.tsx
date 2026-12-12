import { Button, Host, List, RNHostView, SwipeActions } from '@expo/ui/swift-ui';
import { Children, cloneElement } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
    accessibilityLabel,
    disabled as disable,
    dynamicTypeSize,
    environment,
    frame,
    listRowBackground,
    listRowInsets,
    listRowSeparator,
    listRowSpacing,
    listStyle,
    scrollContentBackground,
    tint,
} from '@expo/ui/swift-ui/modifiers';

import { colors } from '../../theme/colors';
import { FONT_SCALE } from '../../theme/fonts';

import type { CounterMembersListProps, CounterMembersListRowProps } from './counter-members-list';

const rowGap = 8;
// Match the 10pt trailing inset measured on the native swipe action.
const trailingInset = Number.parseInt(String(Platform.Version), 10) >= 26 ? 10 : 0;

export function getCounterMemberRowHeight() {
    return Math.max(64, Math.ceil(44 * FONT_SCALE) + rowGap);
}

function getSwipeHeight() {
    return Math.max(52, Math.ceil(24 * FONT_SCALE) + 16);
}

export function CounterMembersList({ children, height }: CounterMembersListProps) {
    const rowHeight = getCounterMemberRowHeight();
    const spacing = rowHeight - getSwipeHeight();
    return (
        <View style={{ height, paddingVertical: spacing / 2 }}>
            <Host
                style={{ flex: 1, marginEnd: -trailingInset }}
                colorScheme='dark'
                ignoreSafeArea='all'
                modifiers={[dynamicTypeSize('xxxLarge')]}
            >
                <List
                    modifiers={[
                        listStyle('plain'),
                        environment('defaultMinListRowHeight', '44'),
                        listRowSpacing(spacing),
                        scrollContentBackground('hidden'),
                    ]}
                >
                    {children}
                </List>
            </Host>
            {Children.map(children, (_, index) => (
                <View pointerEvents='none' style={[styles.separator, { bottom: height - (index + 1) * rowHeight }]} />
            ))}
        </View>
    );
}

export function CounterMembersListRow({ children, username, disabled, onRemove, testID }: CounterMembersListRowProps) {
    const swipeHeight = getSwipeHeight();
    return (
        <SwipeActions
            modifiers={[
                frame({ height: swipeHeight }),
                listRowInsets({ top: 0, bottom: 0, leading: 0, trailing: 0 }),
                listRowBackground(colors.surface),
                listRowSeparator('hidden'),
            ]}
        >
            <RNHostView>
                {cloneElement(children, {
                    style: [
                        children.props.style,
                        { height: swipeHeight, paddingEnd: trailingInset, borderBottomWidth: 0 },
                    ],
                })}
            </RNHostView>
            {onRemove && (
                <SwipeActions.Actions edge='trailing' allowsFullSwipe>
                    {/* Confirmation opens first. A destructive role would animate removal before confirmation. */}
                    <Button
                        label='Remove'
                        onPress={onRemove}
                        modifiers={[
                            tint(colors.dangerButton),
                            disable(disabled),
                            accessibilityLabel(`Remove ${username}`),
                        ]}
                        testID={testID}
                    />
                </SwipeActions.Actions>
            )}
        </SwipeActions>
    );
}

const styles = StyleSheet.create({
    separator: {
        position: 'absolute',
        start: 0,
        end: 0,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.divider,
    },
});
