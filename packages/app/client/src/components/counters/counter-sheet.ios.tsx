import { BottomSheet, Host, RNHostView, VStack } from '@expo/ui/swift-ui';
import {
    interactiveDismissDisabled,
    presentationBackground,
    presentationDetents,
    presentationDragIndicator,
} from '@expo/ui/swift-ui/modifiers';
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
    startHeight,
    testID = 'home-counter-form',
}: CounterSheetProps) {
    const { width } = useWindowDimensions();

    return (
        <Host style={{ position: 'absolute', width }} pointerEvents='none'>
            <BottomSheet
                isPresented={visible}
                onIsPresentedChange={(presented) => {
                    if (!presented) onDismiss();
                }}
            >
                <VStack
                    spacing={0}
                    modifiers={[
                        // The sheet does not change height when a row shows or hides.
                        presentationDetents(startHeight ? [{ fraction: startHeight }, 'large'] : ['large']),
                        presentationDragIndicator('visible'),
                        interactiveDismissDisabled(loading),
                        presentationBackground(colors.surface),
                    ]}
                    testID={testID}
                >
                    <RNHostView>
                        <GestureHandlerRootView style={{ flexGrow: 1, height: 0, paddingTop: 16 }}>
                            {children}
                        </GestureHandlerRootView>
                    </RNHostView>
                    {/* Native layout anchors the footer without resizing its React Native content during a drag. */}
                    <RNHostView matchContents>{footer}</RNHostView>
                </VStack>
            </BottomSheet>
        </Host>
    );
}
