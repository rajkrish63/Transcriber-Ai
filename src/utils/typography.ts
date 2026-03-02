import { Dimensions, PixelRatio } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Guideline sizes are based on standard ~5" screen mobile device
const guidelineBaseWidth = 375;

/**
 * Normalizes font size based on screen width AND system font size preference.
 * Fully respects the user's Accessibility font scale setting (no dampening).
 */
export const normalize = (size: number): number => {
    const screenScale = SCREEN_WIDTH / guidelineBaseWidth;
    const fontScale = PixelRatio.getFontScale();

    // Apply screen scale first, then multiply by system font scale directly.
    // This gives 1:1 obedience to the user's Display → Font size setting.
    const newSize = size * screenScale * fontScale;
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
};

/**
 * Returns a line height proportional to the font size.
 */
export const getLineHeight = (fontSize: number, multiplier = 1.5): number => {
    return Math.round(fontSize * multiplier);
};
