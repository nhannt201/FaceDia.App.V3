import React, { forwardRef, useImperativeHandle, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import AppImages from '../assets/images';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { AcneItemConfig } from '../types/api.types';
import { responsive } from '../utils/responsive';

interface InfoModalProps {
    visible: boolean;
    onClose: () => void;
}

const parseBBCode = (text: string) => {
    const parts = text.split(/(\[list\].*?\[\/list\]|\[numbered\].*?\[\/numbered\]|\[item\].*?\[\/item\]|\[b\].*?\[\/b\]|\[i\].*?\[\/i\]|\[u\].*?\[\/u\]|\n)/g);
    const listItems: JSX.Element[] = [];

    parts.forEach((part, index) => {
        if (part.startsWith('[t]') && part.endsWith('[/t]')) {
            listItems.push(<Text key={index} style={[styles.item, { marginLeft: responsive.widthPixel(20) }]}>{part.slice(3, -4)}</Text>);
        } else if (part.startsWith('[b]') && part.endsWith('[/b]')) {
            listItems.push(<Text key={index} style={[styles.itemLabel, { marginTop: responsive.widthPixel(8), marginBottom: responsive.widthPixel(4) }]}>{part.slice(3, -4)}</Text>);
        } else if (part.startsWith('[i]') && part.endsWith('[/i]')) {
            listItems.push(<Text key={index} style={[styles.item, { fontStyle: 'italic' }]}>{part.slice(3, -4)}</Text>);
        } else if (part.startsWith('[u]') && part.endsWith('[/u]')) {
            listItems.push(<Text key={index} style={[styles.item, { textDecorationLine: 'underline' }]}>{part.slice(3, -4)}</Text>);
        } else if (part === '\n') {
            listItems.push(<Text style={styles.item} key={index}>{'\n'}</Text>);
        } else if (part !== '') {
            listItems.push(<Text style={styles.item} key={index}>{part}</Text>);
        }
    });

    return listItems;
};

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
                        <Image source={{ uri: data?.imageLink }} style={styles.image} />
                        {/* <Image source={AppImages[data?.acneType.toLowerCase() as keyof typeof AppImages]} style={styles.image} /> */}
                        <View style={styles.guideContainer}>


                            <Text style={styles.title}>{t('reason')}</Text>
                            {data?.data.reason[t('language')]?.map((item: string) => {
                                return parseBBCode(item);
                            })}
                            <View style={{ height: responsive.heightPixel(24) }} />
                            <Text style={styles.title}>{t('resolve')}</Text>
                            {data?.data.resolve[t('language')]?.map((item: string) => {
                                return parseBBCode(item);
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
        marginBottom: responsive.heightPixel(8),
        marginTop: responsive.heightPixel(12),
    },
    item: {
        ...Typography.bodyLargeRead,
        color: AppColors.strong,
        marginBottom: responsive.heightPixel(4),
        lineHeight: responsive.heightPixel(20),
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
    image: {
        width: responsive.widthPixel(200),
        height: responsive.heightPixel(180),
        alignSelf: 'center',
        borderRadius: responsive.widthPixel(4),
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