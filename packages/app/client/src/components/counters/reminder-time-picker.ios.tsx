import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, dynamicTypeSize, labelsHidden } from '@expo/ui/swift-ui/modifiers';

import type { ReminderTimePickerProps } from './reminder-time-picker';

export function ReminderTimePicker({ value, onChange }: ReminderTimePickerProps) {
    return (
        // As the system option rows do, the picker keeps one size at every text size.
        <Host matchContents colorScheme='dark' modifiers={[dynamicTypeSize('large')]}>
            <DatePicker
                title='Time'
                selection={value}
                displayedComponents={['hourAndMinute']}
                onDateChange={onChange}
                modifiers={[datePickerStyle('compact'), labelsHidden()]}
            />
        </Host>
    );
}
