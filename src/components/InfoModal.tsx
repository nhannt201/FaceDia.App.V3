import React, { forwardRef, useImperativeHandle, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { AcneItemConfig } from '../types/api.types';
import { responsive } from '../utils/responsive';
import AppImages from '../assets/images';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';

interface InfoModalProps {
    visible: boolean;
    onClose: () => void;
}

const InfoModal = ({ visible, onClose }: InfoModalProps, ref: React.ForwardedRef<InfoModalRef>) => {
    const { t } = useTranslation();
    const [data, setData] = useState<AcneItemConfig | null>(null);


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

    const updateModalData = (newData: AcneItemConfig) => {
        setData(newData);
    };

    useImperativeHandle(ref, () => ({
        updateModalData
    }));

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.container}>
                <View style={styles.content}>
                    <View style={styles.header} >
                        <View style={styles.headerLeft} />
                        <Text style={styles.headerTitle}>{data?.data?.name?.[t('language')]}</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Image source={AppImages.ic_close} style={styles.closeButton} />
                        </TouchableOpacity>
                    </View>
                    <ScrollView >
                        <Image source={AppImages[data?.acneName as keyof typeof AppImages]} style={styles.image} />
                        <View style={styles.guideContainer}>


                            <Text style={styles.title}>{t('reason')}</Text>
                            {data?.data.reason[t('language')]?.map((item: string, index: number) => {
                                const arr = item.split(':');
                                return (
                                    <Text key={index}>
                                        <Text key={index} style={styles.itemLabel}>{`${index + 1}. ${arr[0]}:`}</Text>
                                        <Text style={styles.item}>{`${arr[1]}`}</Text>
                                    </Text>
                                )
                            })}
                            <Text style={styles.title}>{t('resolve')}</Text>
                            {data?.data.resolve[t('language')]?.map((item: string, index: number) => {
                                const arr = item.split(':');
                                return (
                                    <Text key={index}>
                                        <Text style={styles.itemLabel}>{`${index + 1}. ${arr[0]}:`}</Text>
                                        <Text style={styles.item}>{`${arr[1]}`}</Text>
                                    </Text>
                                )
                            })}
                            <View style={{ height: responsive.heightPixel(20) }} />
                        </View>
                    </ScrollView>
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
        lineHeight: responsive.heightPixel(20),
    },
    itemLabel: {
        ...Typography.bodyLargeMedium,
        color: AppColors.strong,
        lineHeight: responsive.heightPixel(24),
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
    image: {
        width: responsive.widthPixel(375),
        height: responsive.heightPixel(280),
    },



});

export const useInfoModal = () => {
    const [data, setData] = useState<AcneItemConfig | null>(null);

    const setDataAcne = (newData: AcneItemConfig) => {
        setData(newData);
    };

    return { data, setDataAcne };
};

export type InfoModalRef = {
    updateModalData: (data: AcneItemConfig) => void;
};

export default forwardRef<InfoModalRef, InfoModalProps>(InfoModal);