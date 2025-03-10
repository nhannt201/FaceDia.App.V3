import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  BackHandler,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import Button from './Button';
import { responsive } from '../utils/responsive';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';

interface FeedbackModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (feedback: string) => Promise<void>;
  isLoading: boolean;
}

const FeedbackModal = ({
  visible,
  onClose,
  onSubmit,
  isLoading,
}: FeedbackModalProps) => {
  const { t } = useTranslation();
  const [feedback, setFeedback] = useState('');

  React.useEffect(() => {
    const backAction = () => {
      onClose();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [onClose]);

  const handleSubmit = async () => {
    if (feedback.trim()) {
      await onSubmit(feedback);
      setFeedback(''); // Clear feedback after submission
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
      >
        <View style={styles.overlay}>
          <TouchableOpacity
            style={styles.overlayTouchable}
            activeOpacity={1}
            onPress={onClose}
          >
            <View style={styles.modalContainer}>
              <View style={styles.header}>
                <Text style={styles.title}>{t('sendFeedback')}</Text>
                <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                  <Text style={styles.closeText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                contentContainerStyle={styles.contentContainer}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={styles.description}>
                  {t('feedbackDescription')}
                </Text>

                <TextInput
                  style={styles.input}
                  placeholder={t('enterYourFeedback')}
                  placeholderTextColor={AppColors.hintText}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                  value={feedback}
                  onChangeText={setFeedback}
                />

                <Button
                  variant="primary"
                  title={isLoading ? t('sending') : t('submit')}
                  onPress={handleSubmit}
                  style={styles.submitButton}
                  disabled={feedback.trim().length === 0 || isLoading}
                />
              </ScrollView>
            </View>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
  },
  overlayTouchable: {
    flex: 1,
    justifyContent: 'center',
  },
  modalContainer: {
    backgroundColor: AppColors.white,
    borderRadius: 20,
    marginHorizontal: responsive.widthPixel(20),
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    paddingVertical: responsive.heightPixel(16),
    borderBottomWidth: 1,
    borderBottomColor: AppColors.stroke,
  },
  title: {
    ...Typography.title2,
    color: AppColors.strong,
    textAlign: 'center',
  },
  closeButton: {
    position: 'absolute',
    right: responsive.widthPixel(16),
    padding: responsive.widthPixel(8),
  },
  closeText: {
    fontSize: 20,
    color: AppColors.subText,
  },
  contentContainer: {
    padding: responsive.widthPixel(24),
    alignItems: 'center',
  },
  logo: {
    width: responsive.widthPixel(80),
    height: responsive.widthPixel(80),
    marginBottom: responsive.heightPixel(16),
  },
  description: {
    ...Typography.bodyLargeRegular,
    color: AppColors.subText,
    textAlign: 'center',
    marginBottom: responsive.heightPixel(24),
  },
  input: {
    ...Typography.bodyMediumRegular,
    color: AppColors.strong,
    borderWidth: 1,
    borderColor: AppColors.stroke,
    borderRadius: responsive.widthPixel(8),
    padding: responsive.widthPixel(12),
    height: responsive.heightPixel(120),
    marginBottom: responsive.heightPixel(24),
    width: '100%',
    backgroundColor: AppColors.light,
  },
  submitButton: {
    width: '100%',
  },
});

export default FeedbackModal;
