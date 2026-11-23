import { Button, Host, Image, Popover, Text } from '@expo/ui/swift-ui';
import {
    accessibilityLabel,
    buttonStyle,
    fixedSize,
    font,
    foregroundStyle,
    frame,
    padding,
} from '@expo/ui/swift-ui/modifiers';
import { useState } from 'react';

import { colors } from '../../theme/colors';
import { FONT_SCALE } from '../../theme/fonts';

import type { InfoTipProps } from './info-tip';

export function InfoTip({ label, text, testID }: InfoTipProps) {
    const [open, setOpen] = useState(false);

    return (
        <Host matchContents colorScheme='dark' ignoreSafeArea='all'>
            <Popover isPresented={open} onIsPresentedChange={setOpen}>
                <Popover.Trigger>
                    <Button
                        onPress={() => setOpen(true)}
                        testID={testID}
                        modifiers={[
                            buttonStyle('plain'),
                            accessibilityLabel(label),
                            frame({ width: 10 + 18 * FONT_SCALE, height: 10 + 18 * FONT_SCALE }),
                        ]}
                    >
                        <Image systemName='info.circle' size={18 * FONT_SCALE} color={colors.muted} />
                    </Button>
                </Popover.Trigger>
                <Popover.Content>
                    <Text
                        modifiers={[
                            font({ size: 15 * FONT_SCALE }),
                            foregroundStyle(colors.text),
                            // A fixed width with a free height wraps the text inside the popover.
                            frame({ width: 260 }),
                            fixedSize({ horizontal: false, vertical: true }),
                            padding({ all: 14 }),
                        ]}
                    >
                        {text}
                    </Text>
                </Popover.Content>
            </Popover>
        </Host>
    );
}
