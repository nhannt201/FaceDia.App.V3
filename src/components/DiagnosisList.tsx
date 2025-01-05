import React from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { DiagnosisItem } from './DiagnosisItem';
import { DiagnosisRecord } from '../types';
import { HistoryHeader } from './HistoryHeader';

type Props = {
    data: DiagnosisRecord[];
};

export const DiagnosisList: React.FC<Props> = ({ data }) => (
    <View style={styles.historyContainer}>
        <HistoryHeader />
        <FlatList
            data={data}
            renderItem={({ item }) => <DiagnosisItem item={item} />}
            keyExtractor={item => item.id}
        />
    </View>
);

const styles = StyleSheet.create({
    historyContainer: {
        flex: 1,
    },
}); 