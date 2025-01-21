import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, BackHandler, ToastAndroid } from 'react-native';
import { DiagnosisList } from '../components/DiagnosisList';
import { HeaderHome } from '../components/HeaderHome';
import { NewDiagnosisButton } from '../components/NewDiagnosisButton';

import { StackNavigationProp } from '@react-navigation/stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppColors from '../constants/colors';
import { useTranslation } from 'react-i18next';

interface HomeScreenProps {
  navigation: StackNavigationProp<any>;
}

const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const { t } = useTranslation();
  const backPressCount = useRef(0);

  useEffect(() => {
    const backAction = () => {
      backPressCount.current += 1;
      if (backPressCount.current === 1) {
        ToastAndroid.show(t('backToExit'), ToastAndroid.SHORT);
        setTimeout(() => {
          backPressCount.current = 0;
        }, 2000); // Reset count after 2 seconds
        return true; // Prevent default back action
      } else if (backPressCount.current === 2) {
        BackHandler.exitApp(); // Close the app
        return true; // Prevent default back action
      }
      return false; // Allow default back action
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction
    );

    return () => backHandler.remove(); // Clean up the event listener
  }, [t]);

  return (
    <SafeAreaView style={styles.container}>
      <HeaderHome />
      <View style={styles.body}>
        <NewDiagnosisButton
          navigation={navigation}
        />
        <DiagnosisList navigation={navigation} />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.white,
  },
  body: {
    flex: 1,
    backgroundColor: AppColors.white,

  },
});

export default HomeScreen; 