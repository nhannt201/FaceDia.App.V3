import React from 'react';
import { View, Text, StyleSheet, Modal, Image, BackHandler } from 'react-native';
import { useTranslation } from 'react-i18next';
import Button from './Button';
import { Typography } from '../constants/typography';
import { responsive } from '../utils/responsive';
import AppColors from '../constants/colors';
import AppImages from '../assets/images';

interface DeleteConfirmModalProps {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => void;
    message?: string;
}

const DeleteConfirmModal = ({
    visible,
    onClose,
    onConfirm,
    message,
}: DeleteConfirmModalProps) => {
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


    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <View style={styles.modalContainer}>
                    <Image
                        source={AppImages.img_trash_bin}
                        resizeMode="contain"
                        style={styles.trash}
                    />
                    <Text style={styles.title}>{t('deleteDia')}</Text>
                    <Text style={styles.message}>{t(message ?? 'areYouSureToDelete')}</Text>
                    <View style={styles.buttonContainer}>
                        <Button
                            variant="secondary"
                            title={t('cancel')}
                            onPress={onClose}
                            style={styles.button}
                        />
                        <Button
                            variant="primary"
                            title={t('confirm')}
                            onPress={onConfirm}
                            style={styles.button}
                        />
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContainer: {
        backgroundColor: AppColors.white,
        borderRadius: 8,
        padding: responsive.widthPixel(16),
        width: '90%',
        maxWidth: 400,
        alignItems: "center"
    },
    message: {
        ...Typography.bodyLargeRegular,
        textAlign: 'center',
        marginBottom: responsive.heightPixel(24),
        color: AppColors.subText
    },
    title: {
        ...Typography.title1Medium,
        textAlign: 'center',
        marginBottom: responsive.heightPixel(8),
        color: AppColors.strong
    },
    buttonContainer: {
        flexDirection: 'row',
        gap: responsive.widthPixel(12),
    },
    button: {
        flex: 1,
    },
    trash: {
        marginVertical: responsive.heightPixel(32),
        width: responsive.widthPixel(96),
        height: responsive.widthPixel(96),
    }
});

export default DeleteConfirmModal; 