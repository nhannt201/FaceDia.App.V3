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

            if (isAvailable) {
                InAppReview.RequestInAppReview()
                    .then((hasFlowFinishedSuccessfully) => {
                        // when return true in android it means user finished or close review flow
                        console.log('InAppReview in android', hasFlowFinishedSuccessfully);

                        // when return true in ios it means review flow lanuched to user.
                        console.log(
                            'InAppReview in ios has launched successfully',
                            hasFlowFinishedSuccessfully,
                        );

                        // 1- you have option to do something ex: (navigate Home page) (in android).
                        // 2- you have option to do something,
                        // ex: (save date today to lanuch InAppReview after 15 days) (in android and ios).

                        // 3- another option:
                        if (hasFlowFinishedSuccessfully) {
                            // do something for ios
                            // do something for android
                        }

                        // for android:
                        // The flow has finished. The API does not indicate whether the user
                        // reviewed or not, or even whether the review dialog was shown. Thus, no
                        // matter the result, we continue our app flow.

                        // for ios
                        // the flow lanuched successfully, The API does not indicate whether the user
                        // reviewed or not, or he/she closed flow yet as android, Thus, no
                        // matter the result, we continue our app flow.
                    })
                    .catch((error) => {
                        //we continue our app flow.
                        // we have some error could happen while lanuching InAppReview,
                        // Check table for errors and code number that can return in catch.
                        console.log(error);
                    });
                console.log('RequestInAppReview success');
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