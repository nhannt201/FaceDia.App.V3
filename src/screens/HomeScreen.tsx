import React from 'react';
import { StyleSheet, View } from 'react-native';
import { DiagnosisList } from '../components/DiagnosisList';
import { HeaderHome } from '../components/HeaderHome';
import { NewDiagnosisButton } from '../components/NewDiagnosisButton';

import { StackNavigationProp } from '@react-navigation/stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppColors from '../constants/colors';
import { responsive } from '../utils/responsive';

interface HomeScreenProps {
  navigation: StackNavigationProp<any>;
}

const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  

  return (
    <SafeAreaView style={styles.container}>
      <HeaderHome />
      <View style={styles.body}>
        <NewDiagnosisButton
          navigation={navigation}
        />
        <DiagnosisList  navigation={navigation} />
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
    paddingHorizontal: responsive.widthPixel(16),
  },
});

export default HomeScreen; 