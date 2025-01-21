    import React from 'react';
import { View, Text, Modal, StyleSheet } from 'react-native';
import LottieView from 'lottie-react-native';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import { responsive } from '../utils/responsive';
import { useTranslation } from 'react-i18next';

type LoadingModalProps = {
    visible: boolean;
    onClose?: () => void;
};

const LoadingModal = ({ visible, onClose }: LoadingModalProps) => {
    const { t } = useTranslation();
    return (
        <Modal
            transparent
            visible={visible}
            onRequestClose={onClose}
            animationType="fade"
        >
            <View style={styles.container}>
                <View style={styles.content}>
                    <LottieView
                        source={require('../assets/animations/loading.json')}
                        autoPlay
                        loop
                        style={styles.lottie}
                    />
                    <Text style={styles.loadingText}>{t('diagnosing')}...</Text>
                    <Text style={styles.description}>
                        {t('systemIsDiagnosing')}
                    </Text>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        backgroundColor: AppColors.white,
        borderRadius: 16,
        padding: responsive.widthPixel(24),
        alignItems: 'center',
        width: '80%',
    },
    loadingText: {
        ...Typography.title1Medium,
        color: AppColors.strong,
        marginTop: responsive.heightPixel(16),
        marginBottom: responsive.heightPixel(8),
    },
    description: {
        ...Typography.bodyLargeRegular,
        color: AppColors.subText,
        textAlign: 'center',
    },
    lottie: {
        width: responsive.widthPixel(120),
        height: responsive.widthPixel(120),
    },
});

export default LoadingModal; 