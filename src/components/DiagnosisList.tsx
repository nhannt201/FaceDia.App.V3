import React from 'react';
import { View, StyleSheet, FlatList, Text, Image } from 'react-native';
import { DiagnosisItem } from './DiagnosisItem';
import { DiagnosisRecord } from '../types';
import { HistoryHeader } from './HistoryHeader';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import AppImages from '../assets/images';
import { responsive } from '../utils/responsive';

type Props = {
    data: DiagnosisRecord[];
};

const EmptyListComponent = () => (
    <View style={styles.emptyContainer}>
        <Image
            source={AppImages.empty_data}
            style={styles.emptyImage}
            resizeMode="contain"
        />
        <Text style={styles.emptyText}>
            Chưa có chẩn đoán
        </Text>
    </View>
);

export const DiagnosisList: React.FC<Props> = ({ data }) => (
    <View style={styles.historyContainer}>
        <HistoryHeader />
        <FlatList
            data={data}
            renderItem={({ item }) => <DiagnosisItem item={item} />}
            keyExtractor={item => item.id}
            ListEmptyComponent={EmptyListComponent}
        />
    </View>
);

const styles = StyleSheet.create({
    historyContainer: {
        flex: 1,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: responsive.heightPixel(80),
    },
    emptyImage: {
        width: responsive.widthPixel(127),
        height: responsive.widthPixel(127),
        marginBottom: responsive.heightPixel(16),
    },
    emptyText: {
        ...Typography.bodyLargeRegular,
        color: AppColors.hintText,
    },
}); 