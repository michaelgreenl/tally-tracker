import { BottomSheet } from '@expo/ui/community/bottom-sheet';
import { useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { colors } from '../../theme/colors';

import type { CounterSheetProps } from './counter-sheet';

export function CounterSheet({
    visible,
    loading,
    onDismiss,
    children,
    footer,
    height,
    testID = 'home-counter-form',
}: CounterSheetProps) {
    const { fontScale, height: windowHeight } = useWindowDimensions();
    const fitted = Math.min((100 * height * fontScale) / windowHeight, 90);

    return (
        <BottomSheet
            index={visible ? 0 : -1}
            snapPoints={fitted < 90 ? [`${fitted}%`, '90%'] : ['90%']}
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
