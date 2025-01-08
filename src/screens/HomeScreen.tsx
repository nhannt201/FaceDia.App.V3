import React from 'react';
import { StyleSheet, SafeAreaView } from 'react-native';
import { HeaderHome } from '../components/HeaderHome';
import { NewDiagnosisButton } from '../components/NewDiagnosisButton';
import { DiagnosisList } from '../components/DiagnosisList';
import { DiagnosisRecord } from '../types';
import { StackNavigationProp } from '@react-navigation/stack';

interface HomeScreenProps {
  navigation: StackNavigationProp<any>;
}

const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const mockData: DiagnosisRecord[] = [
    { id: '2912', date: '29/12/2024', time: '10:14', acneAreas: 8, severity: 'high' },
    { id: '2812-1', date: '28/12/2024', time: '10:14', acneAreas: 8, severity: 'high' },
    { id: '2812', date: '28/12/2024', time: '10:14', acneAreas: 4, severity: 'medium' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <HeaderHome />
      <NewDiagnosisButton
        navigation={navigation}
      />
      <DiagnosisList data={mockData} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
  },
});

export default HomeScreen; 