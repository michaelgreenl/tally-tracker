import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, dynamicTypeSize, labelsHidden } from '@expo/ui/swift-ui/modifiers';

import type { TimePickerProps } from './time-picker';

// A time of today. The picker shows only the hour and the minute.
function timeToday(minute: number) {
    const date = new Date();
    date.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
    return date;
}

export function TimePicker({ label, minute, maxMinute, wheel, onChange, testID }: TimePickerProps) {
    return (
        // As the system option rows do, the picker keeps one size at every text size.
        <Host matchContents colorScheme='dark' modifiers={[dynamicTypeSize('xxxLarge')]}>
            <DatePicker
                title={label}
                selection={timeToday(minute)}
                range={maxMinute === undefined ? undefined : { end: timeToday(maxMinute) }}
                displayedComponents={['hourAndMinute']}
                onDateChange={(date) => onChange(date.getHours() * 60 + date.getMinutes())}
                modifiers={[datePickerStyle(wheel ? 'wheel' : 'compact'), labelsHidden()]}
                testID={testID}
            />
        </Host>
    );
}
