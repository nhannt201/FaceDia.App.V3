import React from 'react';
import { StyleSheet, SafeAreaView } from 'react-native';
import { Header } from '../components/Header';
import { NewDiagnosisButton } from '../components/NewDiagnosisButton';
import { DiagnosisList } from '../components/DiagnosisList';
import { DiagnosisRecord } from '../types';

const HomeScreen: React.FC = () => {
  const mockData: DiagnosisRecord[] = [
    { id: '2912', date: '29/12/2024', time: '10:14', acneAreas: 8, severity: 'high' },
    { id: '2812-1', date: '28/12/2024', time: '10:14', acneAreas: 8, severity: 'high' },
    { id: '2812', date: '28/12/2024', time: '10:14', acneAreas: 4, severity: 'medium' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <Header />
      <NewDiagnosisButton />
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