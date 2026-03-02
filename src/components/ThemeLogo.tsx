import React from 'react';
import { Animated, ImageProps, ImageSourcePropType } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';

interface ThemeLogoProps extends Omit<ImageProps, 'source'> {
    // Optional: allow overriding the scale or other animated props if needed
    // For now we just pass through standard ImageProps (minus source)
}

const ThemeLogo: React.FC<ThemeLogoProps> = (props) => {
    const { isDark } = useAppTheme();

    const logoSource: ImageSourcePropType = isDark
        ? require('../assets/logo_dark.png')
        : require('../assets/logo_light.png');

    // We use Animated.Image here because LandingScreen expects an Animated image
    // If we wanted a static one, we could just use Image.
    return (
        <Animated.Image
            {...props}
            source={logoSource}
        />
    );
};

export default ThemeLogo;
