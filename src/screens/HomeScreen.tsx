import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../translations/i18n';

type Language = 'en' | 'vi';

const HomeScreen: React.FC = () => {
  const { t } = useTranslation();

  const handleChangeLanguage = (language: Language): void => {
    changeLanguage(language);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.text}>{t('welcome')}</Text>

      {/* Language switcher buttons */}
      <View style={styles.languageContainer}>
        <TouchableOpacity
          style={styles.languageButton}
          onPress={() => handleChangeLanguage('en')}
        >
          <Text style={styles.buttonText}>English</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.languageButton}
          onPress={() => handleChangeLanguage('vi')}
        >
          <Text style={styles.buttonText}>Tiếng Việt</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  text: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  languageContainer: {
    flexDirection: 'row',
    marginTop: 20,
  },
  languageButton: {
    backgroundColor: '#007AFF',
    padding: 10,
    borderRadius: 8,
    marginHorizontal: 5,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
  },
});

export default HomeScreen; 