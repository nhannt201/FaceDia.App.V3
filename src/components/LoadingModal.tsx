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
  uploadProgress?: number; // Phần trăm đã upload (0-100)
};

const LoadingModal = ({
  visible,
  onCancel,
  retryAttempt = 0,
  maxRetry = 5,
  uploadProgress = 0,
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
          
          {/* Chỉ hiển thị thanh tiến trình */}
          <View style={styles.progressBar}>
            <View 
              style={[
                styles.progressFill,
                { width: `${Math.min(uploadProgress, 100)}%` }
              ]} 
            />
          </View>
          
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
    marginBottom: responsive.heightPixel(16),
  },
  progressBar: {
    width: '100%',
    height: responsive.heightPixel(8),
    backgroundColor: AppColors.stroke,
    borderRadius: responsive.heightPixel(4),
    overflow: 'hidden',
    marginBottom: responsive.heightPixel(16),
  },
  progressFill: {
    height: '100%',
    backgroundColor: AppColors.primary,
    borderRadius: responsive.heightPixel(4),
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
