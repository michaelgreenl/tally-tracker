import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, labelsHidden } from '@expo/ui/swift-ui/modifiers';
import { StyleSheet } from 'react-native';

import type { ReminderTimePickerProps } from './reminder-time-picker';

export function ReminderTimePicker({ value, onChange }: ReminderTimePickerProps) {
    return (
        <Host matchContents colorScheme='dark' style={styles.host}>
            <DatePicker
                title='Time'
                selection={value}
                displayedComponents={['hourAndMinute']}
                onDateChange={onChange}
                modifiers={[datePickerStyle('wheel'), labelsHidden()]}
            />
        </Host>
    );
}

const styles = StyleSheet.create({ host: { alignSelf: 'center' } });
