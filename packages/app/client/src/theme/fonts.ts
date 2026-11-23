import { Platform } from 'react-native';

export const fonts = {
    display: 'Quicksand',
} as const;

// App text has one fixed size on iOS and Android: the design size times this scale.
// The scale is the xxxLarge text size of iOS. The web uses the design size, and the browser zoom changes it.
export const FONT_SCALE = Platform.OS === 'web' ? 1 : 1.353;
