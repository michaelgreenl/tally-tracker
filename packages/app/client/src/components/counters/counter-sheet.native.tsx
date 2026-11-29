import { BottomSheet } from '@expo/ui/community/bottom-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { colors } from '../../theme/colors';

import type { CounterSheetProps } from './counter-sheet';

export function CounterSheet({
    visible,
    loading,
    onDismiss,
    children,
    footer,
    startHeight,
    testID = 'home-counter-form',
}: CounterSheetProps) {
    return (
        <BottomSheet
            index={visible ? 0 : -1}
            // The sheet does not change height when a row shows or hides.
            snapPoints={startHeight ? [`${startHeight * 100}%`, '90%'] : ['90%']}
            enablePanDownToClose={!loading}
            onDismiss={onDismiss}
            backgroundStyle={{ backgroundColor: colors.surface }}
        >
            <GestureHandlerRootView accessibilityViewIsModal style={{ flex: 1 }} testID={testID}>
                {children}
                {footer}
            </GestureHandlerRootView>
        </BottomSheet>
    );
}
