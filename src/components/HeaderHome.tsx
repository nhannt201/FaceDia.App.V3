import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Linking } from 'react-native';
import AppImages from '../assets/images';
import { responsive } from '../utils/responsive';
import { Typography } from '../constants/typography';
import AppConfig from '../constants/appConfig';
import InAppReview from 'react-native-in-app-review';

export const HeaderHome: React.FC = () => (
    <View style={styles.header}>
        <Image source={AppImages.logo} style={styles.avatar} />
        <View style={styles.titleContainer}>
            <Text style={Typography.title2}>FaceDia</Text>
            <Text style={Typography.bodySmall}>Acne Diagnostic Scan</Text>
        </View>
        <TouchableOpacity onPress={async () => {
            const isAvailable = await InAppReview.isAvailable();
            console.log('isAvailable', isAvailable);

            if (isAvailable) {
                await InAppReview.RequestInAppReview();
            } else {
                Linking.openURL(AppConfig.playStoreUrl);
            }
        }}>
            <Image source={AppImages.rate_app} resizeMode="contain" style={styles.themeIcon} />
        </TouchableOpacity>
    </View>
);

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: responsive.widthPixel(16),
        height: responsive.heightPixel(64),
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
    },
    titleContainer: {
        flex: 1,
        marginLeft: responsive.widthPixel(12),
        flexDirection: 'column',
        alignItems: 'flex-start',
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#2D6A4F',
    },
    subtitle: {
        fontSize: 16,
        color: '#333',
    },

    themeIcon: {
        width: responsive.widthPixel(40),
        height: responsive.heightPixel(40),
    },
}); 