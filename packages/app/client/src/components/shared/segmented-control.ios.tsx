import { Host, Picker, Text } from '@expo/ui/swift-ui';
import {
    accessibilityLabel,
    controlSize,
    disabled as disable,
    dynamicTypeSize,
    pickerStyle,
    tag,
} from '@expo/ui/swift-ui/modifiers';
import { StyleSheet } from 'react-native';

import type { SegmentedControlProps } from './segmented-control';

// The system control. The selection follows a drag, and the control keeps its size at every text size.
export function SegmentedControl<Value extends string | number>({
    label,
    options,
    selected,
    onSelect,
    disabled,
    testID,
}: SegmentedControlProps<Value>) {
    return (
        <Host
            matchContents={{ vertical: true }}
            colorScheme='dark'
            style={styles.host}
            modifiers={[dynamicTypeSize('xxxLarge'), controlSize('large')]}
        >
            <Picker
                label={label}
                selection={selected}
                onSelectionChange={(value) => onSelect(value as Value)}
                modifiers={[pickerStyle('segmented'), disable(disabled), accessibilityLabel(label)]}
                testID={testID}
            >
                {options.map((option) => (
                    <Text
                        key={option.value}
                        modifiers={[tag(option.value), accessibilityLabel(option.name ?? option.label)]}
                    >
                        {option.label}
                    </Text>
                ))}
            </Picker>
        </Host>
    );
}

const styles = StyleSheet.create({ host: { alignSelf: 'stretch' } });
