import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import LottieView from 'lottie-react-native';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { responsive } from '../utils/responsive';

type LoadingModalProps = {
  visible: boolean;
  onCancel?: () => void;
  retryAttempt?: number; // Số lần thử hiện tại (>= 0)
  maxRetry?: number;
};

const LoadingModal = ({
  visible,
  onCancel,
  retryAttempt = 0,
  maxRetry = 5,
}: LoadingModalProps) => {
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.container}>
        <View style={styles.content}>
          <LottieView
            source={require('../assets/animations/loading.json')}
            autoPlay
            loop
            style={styles.lottie}
          />
          <Text style={styles.loadingText}>
            {retryAttempt > 0
              ? `${t('retrying')} ${retryAttempt}/${maxRetry}`
              : `${t('diagnosing')}...`}
          </Text>
          <Text style={styles.description}>
            {retryAttempt > 0 ? t('waitMoment') : t('systemIsDiagnosing')}
          </Text>
          {onCancel && (
            <TouchableOpacity onPress={onCancel}>
              <Text style={styles.cancelText}>{t('cancel')}</Text>
            </TouchableOpacity>
          )}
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
  cancelText: {
    ...Typography.bodyLargeSemiBold,
    color: AppColors.primary,
    marginTop: responsive.heightPixel(32),
  },
});

export default LoadingModal;
