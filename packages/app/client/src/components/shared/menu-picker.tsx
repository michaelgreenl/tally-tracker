import { Platform } from 'react-native';

import { colors } from '../../theme/colors';

import type { CSSProperties } from 'react';

export type MenuPickerProps<Value extends string | number> = {
    label: string;
    options: readonly { value: Value; label: string }[];
    selected: Value;
    onSelect: (value: Value) => void;
    testID: string;
};

// The look of a picker in a browser.
export const webPickerStyle: CSSProperties = {
    height: 36,
    padding: '0 10px',
    color: colors.text,
    font: '600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    backgroundColor: colors.input,
    border: `2px solid ${colors.border}`,
    borderRadius: 10,
    colorScheme: 'dark',
};

// One choice from a long list. iOS uses the system menu in menu-picker.ios.tsx. Android has no picker yet.
export function MenuPicker<Value extends string | number>({
    label,
    options,
    selected,
    onSelect,
    testID,
}: MenuPickerProps<Value>) {
    if (Platform.OS !== 'web') return null;
    return (
        <select
            aria-label={label}
            data-testid={testID}
            onChange={(event) => onSelect(options[event.target.selectedIndex].value)}
            style={webPickerStyle}
            value={selected}
        >
            {options.map((option) => (
                <option key={option.value} value={option.value}>
                    {option.label}
                </option>
            ))}
        </select>
    );
}
