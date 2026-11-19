export type ReminderTimePickerProps = { value: Date; onChange: (value: Date) => void };

// Only iOS schedules reminders, so other platforms never show this picker.
export function ReminderTimePicker(_props: ReminderTimePickerProps) {
    return null;
}
