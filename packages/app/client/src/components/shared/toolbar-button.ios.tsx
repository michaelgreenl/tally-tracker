import { Button, Host, Image } from '@expo/ui/swift-ui';
import {
    accessibilityLabel,
    buttonBorderShape,
    buttonStyle,
    controlSize,
    disabled,
    dynamicTypeSize,
    frame,
    tint,
} from '@expo/ui/swift-ui/modifiers';
import { Platform } from 'react-native';

import { colors } from '../../theme/colors';
import { hapticFeedback } from '../../infra/feedback/haptics';

import type { ToolbarButtonProps } from './toolbar-button';

export function ToolbarButton({ label, icon, role, disabled: unavailable, onPress, testID }: ToolbarButtonProps) {
    const glass = Number.parseInt(String(Platform.Version), 10) >= 26;
    const cancel = role === 'cancel' || icon === 'close';
    // Only the button that confirms has the color of the app.
    const plain = cancel || icon === 'edit';
    return (
        <Host matchContents colorScheme='dark' ignoreSafeArea='all' modifiers={[dynamicTypeSize('xxxLarge')]}>
            <Button
                label={icon ? undefined : label}
                role={cancel ? 'cancel' : (role ?? 'default')}
                onPress={() => {
                    hapticFeedback();
                    onPress();
                }}
                testID={testID}
                modifiers={[
                    accessibilityLabel(label),
                    disabled(Boolean(unavailable)),
                    controlSize(icon ? 'regular' : 'large'),
                    buttonStyle(
                        plain ? (glass ? 'glass' : 'bordered') : glass ? 'glassProminent' : 'borderedProminent',
                    ),
                    buttonBorderShape(icon ? 'circle' : 'capsule'),
                    tint(plain ? colors.text : role === 'destructive' ? colors.dangerButton : colors.primary),
                    frame(icon ? { width: 48, height: 48 } : { minWidth: 48, minHeight: 48 }),
                ]}
            >
                {icon && (
                    <Image
                        systemName={icon === 'close' ? 'xmark' : icon === 'edit' ? 'pencil' : 'checkmark'}
                        size={22}
                        modifiers={[frame({ width: 32, height: 32 })]}
                    />
                )}
            </Button>
        </Host>
    );
}
