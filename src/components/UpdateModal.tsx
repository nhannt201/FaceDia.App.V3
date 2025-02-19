import React from 'react';
import { Modal, StyleSheet, Text, View, Image } from 'react-native';
import { useTranslation } from 'react-i18next';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { responsive } from '../utils/responsive';
import AppImages from '../assets/images';
import Button from './Button';

interface UpdateModalProps {
  visible: boolean;
  onUpdate: () => void;
}

const UpdateModal: React.FC<UpdateModalProps> = ({ visible, onUpdate }) => {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.container}>
        <View style={styles.content}>
          <Image source={AppImages.logo} style={styles.logo} />
          <Text style={styles.title}>{t('newVersionAvailable')}</Text>
          <Text style={styles.description}>
            {t('pleaseUpdateToLatestVersion')}
          </Text>
          <Button
            variant="primary"
            title={t('updateNow')}
            onPress={onUpdate}
            style={styles.button}
          />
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
    borderRadius: responsive.widthPixel(20),
    padding: responsive.widthPixel(24),
    width: '80%',
    alignItems: 'center',
  },
  logo: {
    width: responsive.widthPixel(80),
    height: responsive.widthPixel(80),
    marginBottom: responsive.heightPixel(16),
  },
  title: {
    ...Typography.title2,
    color: AppColors.strong,
    marginBottom: responsive.heightPixel(8),
    textAlign: 'center',
  },
  description: {
    ...Typography.bodyLargeRegular,
    color: AppColors.subText,
    textAlign: 'center',
    marginBottom: responsive.heightPixel(24),
  },
  button: {
    width: '100%',
  },
});

export default UpdateModal;
