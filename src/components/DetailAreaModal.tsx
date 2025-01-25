import React from 'react';
import { BackHandler, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppImages from '../assets/images';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { AcneData } from '../types/api.types';
import { responsive } from '../utils/responsive';
import { useTranslation } from 'react-i18next';
import { getAcneAreaName } from '../utils/helpers';
interface DetailAreaModalProps {
    visible: boolean;
    onClose: () => void;
    acneData: AcneData[] | null;
    croppedImage: string | null;
}

const DetailAreaModal: React.FC<DetailAreaModalProps> = ({ visible, onClose, acneData, croppedImage }) => {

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
    const data = acneData?.filter(item => item.percent * 100 > 0.1).sort((a, b) => b.percent - a.percent);
    return (

        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <TouchableOpacity
                style={styles.container}
                activeOpacity={1}
                onPress={onClose}
            >
                <TouchableOpacity
                    style={styles.content}
                    activeOpacity={1}
                    onPress={(e) => e.stopPropagation()}
                >
                    <View style={styles.header}>
                        <View style={styles.headerLeft} />
                        <TouchableOpacity onPress={onClose}>
                            <Image source={AppImages.ic_close} style={styles.closeButton} />
                        </TouchableOpacity>
                    </View>
                    <ScrollView style={styles.guideContainer}>
                        {croppedImage ? <Image source={{ uri: croppedImage }} style={styles.croppedImage} /> : null}
                        <Text style={styles.title}>{t('acnes_info')}</Text>
                        {data ? (
                            data.map((item, index) => (
                                item.percent * 100 > 0.01 ? <View key={index} style={styles.typeRow}>
                                    <Text style={styles.conclusionText}>{getAcneAreaName(item.type, t)}</Text>
                                    <Text style={styles.percentText}>{(item.percent * 100).toFixed(2)}%</Text>
                                </View>
                                    : null
                            ))
                        ) : (
                            <Text>{t('no_data')}</Text>
                        )}
                    </ScrollView>
                </TouchableOpacity>
            </TouchableOpacity>
        </Modal>


    );
};

const styles = StyleSheet.create({
    infoIcon: {
        width: responsive.widthPixel(16),
        height: responsive.widthPixel(16),
    },
    croppedImage: {
        width: responsive.widthPixel(96),
        height: responsive.widthPixel(96),
        borderRadius: responsive.widthPixel(12),
        alignSelf: 'center',
    },
    typeRow: {
        flexDirection: 'row',
        paddingVertical: responsive.heightPixel(14),
        borderBottomWidth: 0.5,
        width: responsive.widthPixel(375 - 42),
        borderBottomColor: AppColors.stroke,
    },
    percentText: {
        ...Typography.bodySmallBold,
        color: AppColors.strong,
    },
    container: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    conclusionText: {
        ...Typography.bodySmallRegular,
        color: AppColors.strong,
        flex: 1,
    },

    content: {
        backgroundColor: 'white',
        marginTop: 'auto',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '70%',
    },
    guideContainer: {
        paddingHorizontal: responsive.widthPixel(20),
    },
    title: {
        ...Typography.bodyLargeSemiBold,
        color: AppColors.strong,
        marginVertical: responsive.heightPixel(8),
    },
    item: {
        ...Typography.bodyLargeRead,
        color: AppColors.strong,
    },
    itemLabel: {
        ...Typography.bodyLargeMedium,
        color: AppColors.strong,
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

export default DetailAreaModal;

