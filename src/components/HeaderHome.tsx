import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, StyleSheet, TouchableOpacity, Image, Linking, ActivityIndicator } from 'react-native';
import AppImages from '../assets/images';
import { responsive } from '../utils/responsive';
import { Typography } from '../constants/typography';
import AppConfig from '../constants/appConfig';
import InAppReview from 'react-native-in-app-review';
import AppColors from '../constants/colors';

export const HeaderHome: React.FC = () => {
      const { t } = useTranslation();

    const [loadingRate, setLoadingRate] = useState(false);

    const handleRateApp = async () => {
        const isAvailable = await InAppReview.isAvailable();

        if (isAvailable) {
            setLoadingRate(true);
            setTimeout(() => {
                InAppReview.RequestInAppReview()
                    .then((hasFlowFinishedSuccessfully) => {
                        // when return true in android it means user finished or close review flow
                        console.log('InAppReview in android', hasFlowFinishedSuccessfully);

                        // when return true in ios it means review flow lanuched to user.
                        console.log(
                            'InAppReview in ios has launched successfully',
                            hasFlowFinishedSuccessfully,
                        );
                        if (hasFlowFinishedSuccessfully) {
                            Linking.openURL(AppConfig.playStoreUrl);
                        }
                        setLoadingRate(false);
                    })
                    .catch((error) => {
                        //we continue our app flow.
                        // we have some error could happen while lanuching InAppReview,
                        // Check table for errors and code number that can return in catch.
                        console.log(error);
                        setLoadingRate(false);
                    });
            }, 1000);
            console.log('RequestInAppReview success');
        } else {
            Linking.openURL(AppConfig.playStoreUrl);
        }
    }
    return (
        <View style={styles.header} >
            <Image source={AppImages.logo} style={styles.avatar} />
            <View style={styles.titleContainer}>
                <Text style={Typography.title2}>FaceDia</Text>
                <Text style={Typography.bodySmall}>{t('appTitle')}</Text>
            </View>
            <TouchableOpacity onPress={handleRateApp} disabled={loadingRate} style={styles.rateAppButton}>
                {loadingRate ? <ActivityIndicator size="small" color={AppColors.primary} /> : <Image source={AppImages.rate_app} resizeMode="contain" style={styles.themeIcon} />}
            </TouchableOpacity>
        </View >
    );
};

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: responsive.widthPixel(16),
        height: responsive.heightPixel(64),
    },
    rateAppButton: {
        justifyContent: 'center',
        alignItems: 'center',
        width: responsive.widthPixel(40),
        height: responsive.heightPixel(40),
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