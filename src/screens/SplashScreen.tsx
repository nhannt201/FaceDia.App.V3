import React, { useEffect, } from 'react';
import { View, StyleSheet, Image, Text } from 'react-native';
import AppImages from '../assets/images';
import { StackNavigationProp } from '@react-navigation/stack';
import { responsive } from '../utils/responsive';
import { Typography } from '../constants/typography';
import { SCREENS } from '../navigation/ScreenName';

// Định nghĩa interface cho props
interface SplashScreenProps {
    navigation: StackNavigationProp<any>;
}

const SplashScreen: React.FC<SplashScreenProps> = ({ navigation }) => {
    useEffect(() => {
        const timer = setTimeout(() => {
            navigation.replace(SCREENS.MAIN_TAB);
        }, 2000);

        return () => clearTimeout(timer);
    }, [navigation]);

    return (
        <View style={styles.container}>
            <View style={styles.logoContainer}>
                <Image
                    source={AppImages.splash}
                    style={styles.logo}
                    resizeMode="contain"
                />
            </View>
            <Text style={[Typography.bodySmallRegular, { marginBottom: responsive.heightPixel(40) }]}>Copyright © 2025 FaceDia Labs</Text>

        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
    },
    logo: {
        width: responsive.widthPixel(106),
        height: responsive.heightPixel(148),
    },
    logoContainer: {
        justifyContent: 'center',
        alignItems: 'center',
        flex: 1,
    },

});

export default SplashScreen; 