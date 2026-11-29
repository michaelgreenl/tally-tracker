import { Platform } from 'react-native';

import { webPickerStyle } from './menu-picker';

export type TimePickerProps = {
    label: string;
    // The time of day, in minutes after midnight.
    minute: number;
    // The last minute that the user can choose.
    maxMinute?: number;
    // Shows the wheels of the picker on iOS, and not the compact button that opens them.
    wheel?: boolean;
    onChange: (minute: number) => void;
    testID: string;
};

const twoDigits = (value: number) => String(value).padStart(2, '0');
const clockText = (minute: number) => `${twoDigits(Math.floor(minute / 60))}:${twoDigits(minute % 60)}`;

// A time of day. iOS uses the system picker in time-picker.ios.tsx. Android has no picker yet.
export function TimePicker({ label, minute, maxMinute, onChange, testID }: TimePickerProps) {
    if (Platform.OS !== 'web') return null;
    return (
        <input
            aria-label={label}
            data-testid={testID}
            onChange={(event) => {
                const [hours, minutes] = event.target.value.split(':').map(Number);
                // The value is empty while the user clears a part of the time.
                if (Number.isInteger(hours) && Number.isInteger(minutes)) onChange(hours * 60 + minutes);
            }}
            max={maxMinute === undefined ? undefined : clockText(maxMinute)}
            style={webPickerStyle}
            type='time'
            value={clockText(minute)}
        />
    );
}
