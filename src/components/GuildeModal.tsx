import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Image, BackHandler } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import { responsive } from '../utils/responsive';
import AppImages from '../assets/images';


const GuideModal = ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
    const { t } = useTranslation();

    React.useEffect(() => {
        const backAction = () => {
            onClose();
            return true;
        };

        const backHandler = BackHandler.addEventListener(
            'hardwareBackPress',
            backAction
        );

        return () => backHandler.remove();
    }, [onClose]);

    const guideItems = [
        {
            title: t('preparation'),
            items: [
                t('cleanEnvironment'),
                t('useQualityDevice'),
            ]
        },
        {
            title: t('capturePosition'),
            items: [
                t('verticalPosition'),
                t('faceInFrame'),
            ]
        },
        {
            title: t('face'),
            items: [
                t('ensureFaceInFrame'),
                t('avoidObstacles'),
            ]
        },
        {
            title: t('lighting'),
            items: [
                t('avoidStrongLight'),
                t('preferNaturalLight'),
            ]
        },
    ];

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            <View style={styles.container}>
                <View style={styles.content}>
                    <View style={styles.header} >
                        <View style={styles.headerLeft} />
                        <Text style={styles.headerTitle}>{t('guide')}</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Image source={AppImages.ic_close} style={styles.closeButton} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.guideContainer}>
                        {guideItems.map((section, index) => (
                            <View key={index} style={styles.section}>
                                <Text style={styles.sectionTitle}>
                                    {`${index + 1}. ${section.title}`}
                                </Text>
                                {section.items.map((item, itemIndex) => (
                                    <Text key={itemIndex} style={styles.sectionItem}>
                                        - {item}
                                    </Text>
                                ))}
                            </View>
                        ))}
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    content: {
        backgroundColor: 'white',
        marginTop: 'auto',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
    },
    guideContainer: {
        padding: responsive.widthPixel(20),
    },
    section: {
        marginBottom: responsive.heightPixel(20),
    },
    sectionTitle: {
        ...Typography.bodyLargeMedium,
        color: AppColors.strong,
        marginBottom: responsive.heightPixel(8),
    },
    sectionItem: {
        ...Typography.bodySmallRegular,
        color: AppColors.strong,
        marginLeft: responsive.widthPixel(16),
        marginBottom: responsive.heightPixel(4),
    },
    closeButton: {
        width: responsive.widthPixel(24),
        height: responsive.heightPixel(24),
        padding: responsive.widthPixel(10),
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',

        padding: responsive.heightPixel(16),
    },
    headerTitle: {
        ...Typography.title2,
        color: AppColors.strong,
        flex: 1,
        textAlign: 'center',
    },
    headerLeft: {
        width: responsive.widthPixel(24),
        height: responsive.heightPixel(24),

    },
});

export default GuideModal; 