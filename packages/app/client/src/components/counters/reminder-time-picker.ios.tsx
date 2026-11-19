import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, dynamicTypeSize, labelsHidden } from '@expo/ui/swift-ui/modifiers';

import type { ReminderTimePickerProps } from './reminder-time-picker';

export function ReminderTimePicker({ value, onChange }: ReminderTimePickerProps) {
    return (
        // At larger text sizes, the compact picker draws outside its frame and covers the row above it.
        <Host matchContents colorScheme='dark' modifiers={[dynamicTypeSize({ max: 'accessibility1' })]}>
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
