import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HeaderHome } from '../components/HeaderHome';
import { NewDiagnosisButton } from '../components/NewDiagnosisButton';
import { DiagnosisList } from '../components/DiagnosisList';
import { DiagnosisRecord } from '../types';
import { StackNavigationProp } from '@react-navigation/stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppColors from '../constants/colors';
import { responsive } from '../utils/responsive';

interface HomeScreenProps {
  navigation: StackNavigationProp<any>;
}

const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const mockData: DiagnosisRecord[] = [

  ];
  // const mockData: DiagnosisRecord[] = [
  //   { id: '2912', date: '29/12/2024', time: '10:14', acneAreas: 8, severity: 'high' },
  //   { id: '2812-1', date: '28/12/2024', time: '10:14', acneAreas: 8, severity: 'high' },
  //   { id: '2812', date: '28/12/2024', time: '10:14', acneAreas: 4, severity: 'medium' },
  // ];

  return (
    <SafeAreaView style={styles.container}>
      <HeaderHome />
      <View style={styles.body}>
        <NewDiagnosisButton
          navigation={navigation}
        />
        <DiagnosisList data={mockData} />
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