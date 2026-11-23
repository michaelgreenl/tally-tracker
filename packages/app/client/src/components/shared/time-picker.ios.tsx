import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, dynamicTypeSize, labelsHidden } from '@expo/ui/swift-ui/modifiers';

import type { TimePickerProps } from './time-picker';

export function TimePicker({ label, minute, onChange, testID }: TimePickerProps) {
    const selection = new Date();
    selection.setHours(Math.floor(minute / 60), minute % 60, 0, 0);

    return (
        // As the system option rows do, the picker keeps one size at every text size.
        <Host matchContents colorScheme='dark' modifiers={[dynamicTypeSize('xxxLarge')]}>
            <DatePicker
                title={label}
                selection={selection}
                displayedComponents={['hourAndMinute']}
                onDateChange={(date) => onChange(date.getHours() * 60 + date.getMinutes())}
                modifiers={[datePickerStyle('compact'), labelsHidden()]}
                testID={testID}
            />
        </Host>
    );
}
