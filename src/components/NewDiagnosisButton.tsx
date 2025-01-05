import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ImageBackground, Image } from 'react-native';
import AppImages from '../assets/images';
import { responsive } from '../utils/responsive';
import { useTranslation } from 'react-i18next';

export const NewDiagnosisButton: React.FC = () => {
  const { t } = useTranslation();

  const createNewDiagnosis = () => {
    console.log('createNewDiagnosis');
  }

  return (
    <TouchableOpacity
      onPress={createNewDiagnosis}
    >
      <ImageBackground
        source={AppImages.bg_create_new_diagnosis}
        style={styles.newDiagnosisButton}
        resizeMode="cover"
      >
        <Image source={AppImages.ic_add} style={styles.icAdd} />
        <Text style={styles.newDiagnosisText}>{t('createNewDiagnosis')}</Text>
      </ImageBackground>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  newDiagnosisButton: {
    paddingVertical: responsive.heightPixel(28),
    borderRadius: 8,
    marginTop: responsive.heightPixel(12),
    marginBottom: responsive.heightPixel(24),
    alignItems: 'center',
    overflow: 'hidden',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  newDiagnosisText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  icAdd: {
    width: responsive.widthPixel(24),
    height: responsive.heightPixel(24),
    marginRight: responsive.widthPixel(8),
  },
}); 