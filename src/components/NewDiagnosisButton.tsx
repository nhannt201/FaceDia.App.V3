import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ImageBackground,
  Image,
} from 'react-native';
import AppImages from '../assets/images';
import { responsive } from '../utils/responsive';
import { useTranslation } from 'react-i18next';

import { SCREENS } from '../navigation/ScreenName';
import { StackNavigationProp } from '@react-navigation/stack';

interface NewDiagnosisButtonProps {
  navigation: StackNavigationProp<any>;
}

export const NewDiagnosisButton: React.FC<NewDiagnosisButtonProps> = ({
  navigation,
}) => {
  const { t } = useTranslation();
  const createNewDiagnosis = () => {
    navigation.navigate(SCREENS.CREATE_DIAGNOSIS);
  };

  return (
    <TouchableOpacity onPress={createNewDiagnosis}>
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
    marginHorizontal: responsive.widthPixel(16),
  },
  newDiagnosisText: {
    color: '#fff',
    fontSize: responsive.fontSize(16),
    fontWeight: '500',
  },
  icAdd: {
    width: responsive.widthPixel(24),
    height: responsive.heightPixel(24),
    marginRight: responsive.widthPixel(8),
  },
});
