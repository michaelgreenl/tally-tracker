import { Host, Picker, Text } from '@expo/ui/swift-ui';
import { buttonBorderShape, buttonStyle, dynamicTypeSize, pickerStyle, tag, tint } from '@expo/ui/swift-ui/modifiers';

import { colors } from '../../theme/colors';

import type { MenuPickerProps } from './menu-picker';

export function MenuPicker<Value extends string | number>({
    label,
    options,
    selected,
    onSelect,
    testID,
}: MenuPickerProps<Value>) {
    return (
        // As the system option rows do, the menu keeps one size at every text size.
        <Host matchContents colorScheme='dark' modifiers={[dynamicTypeSize('xxxLarge')]}>
            <Picker
                label={label}
                selection={selected}
                onSelectionChange={(value) => onSelect(value as Value)}
                // A gray capsule, as the system time picker has.
                modifiers={[
                    pickerStyle('menu'),
                    buttonStyle('bordered'),
                    buttonBorderShape('capsule'),
                    tint(colors.text),
                ]}
                testID={testID}
            >
                {options.map((option) => (
                    <Text key={option.value} modifiers={[tag(option.value)]}>
                        {option.label}
                    </Text>
                ))}
            </Picker>
        </Host>
    );
}
