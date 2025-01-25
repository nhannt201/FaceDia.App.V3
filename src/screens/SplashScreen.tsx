import { StackNavigationProp } from '@react-navigation/stack';
import React, { useEffect, } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import * as RNLocalize from 'react-native-localize';
import AppImages from '../assets/images';
import AppConfig from '../constants/appConfig';
import { Typography } from '../constants/typography';
import { SCREENS } from '../navigation/ScreenName';
import { changeLanguage } from '../translations/i18n';
import { responsive } from '../utils/responsive';

interface SplashScreenProps {
    navigation: StackNavigationProp<any>;
}

const SplashScreen: React.FC<SplashScreenProps> = ({ navigation }) => {
    useEffect(() => {
        setLanguage();
        const timer = setTimeout(() => {
            navigation.replace(SCREENS.MAIN_TAB);
        }, 1000);

        return () => clearTimeout(timer);
    }, [navigation]);

    const setLanguage = () => {
        const deviceLanguage = RNLocalize.getLocales()[0].languageCode;
        const supportedLanguages = AppConfig.languages;
        const finalLanguage = supportedLanguages.includes(deviceLanguage) ? deviceLanguage : AppConfig.defaultLanguage;
        changeLanguage(finalLanguage);
    }
    return (
        <View style={styles.container}>
            <View style={styles.logoContainer}>
                <Image
                    source={AppImages.splash}
                    style={styles.logo}
                    resizeMode="contain"
                />
            </View>
            <Text style={[Typography.bodySmallRegular, { marginBottom: responsive.heightPixel(40) }]}>Copyright © {new Date().getFullYear()} FaceDia Labs</Text>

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
        width: responsive.widthPixel(230),
        height: responsive.heightPixel(230),
    },
    logoContainer: {
        justifyContent: 'center',
        alignItems: 'center',
        flex: 1,
    },

});

export default SplashScreen; 