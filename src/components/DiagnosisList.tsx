import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, FlatList, Text, Image, TouchableOpacity } from 'react-native';
import { DiagnosisItem } from './DiagnosisItem';
import { DiagnosisRecord } from '../types';
import { HistoryHeader } from './HistoryHeader';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import AppImages from '../assets/images';
import { responsive } from '../utils/responsive';
import { diagnosisStorage } from '../utils/diagnosisStorage';
import { StackNavigationProp } from '@react-navigation/stack';
import DeleteConfirmModal from './DeleteConfirmModal';
import { useDeleteConfirm } from '../hooks/useDeleteConfirm';
import { useTranslation } from 'react-i18next';
import { SCREENS } from '../navigation/ScreenName';

type Props = {
    navigation: StackNavigationProp<any>;
};

const EmptyListComponent = () => {
    const { t } = useTranslation();
    return (
        <View style={styles.emptyContainer}>
            <Image
                source={AppImages.empty_data}
                style={styles.emptyImage}
                resizeMode="contain"
            />
            <Text style={styles.emptyText}>
                {t('no_diagnosis')}
            </Text>
        </View>
    );
};

export const DiagnosisList: React.FC<Props> = ({ navigation }) => {
    const { t } = useTranslation();

    const [selectedItems, setSelectedItems] = useState<string[]>([]);
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [diagnosisHistory, setDiagnosisHistory] = useState<DiagnosisRecord[]>([]);
    const { visible, show, hide, handleConfirm } = useDeleteConfirm();

    const [dateRange, setDateRange] = useState<{ start: Date; end: Date }>({ start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), end: new Date() });


    const loadDiagnosisHistory = useCallback(async () => {
        try {
            const results = await diagnosisStorage.getAll();
            const historyArray = Object.values(results)
                .filter(item => {
                    const itemDate = new Date(item.timestamp);
                    return itemDate >= dateRange.start && itemDate <= dateRange.end;
                })
                .sort((a, b) =>
                    new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
                );
            setDiagnosisHistory(historyArray);
        } catch (error) {
            console.error('Error loading diagnosis history:', error);
        }
    }, [dateRange]);


    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', () => {
            loadDiagnosisHistory();
        });

        return unsubscribe;
    }, [navigation, loadDiagnosisHistory]);



    useEffect(() => {
        loadDiagnosisHistory();
    }, [dateRange, loadDiagnosisHistory]);

    const handleDateRangeSelect = (startDate: Date, endDate: Date) => {
        setDateRange({ start: startDate, end: endDate });
        loadDiagnosisHistory();
    };

    const handleLongPress = (refId: string) => {
        setIsSelectionMode(true);
        setSelectedItems([refId]);
    };

    const handleSelect = (refId: string) => {
        if (selectedItems.includes(refId)) {
            setSelectedItems(selectedItems.filter(item => item !== refId));
            if (selectedItems.length === 1) {
                setIsSelectionMode(false);
            }
        } else {
            setSelectedItems([...selectedItems, refId]);
        }
    };

    const handleDelete = async (refIds: string[]) => {
        show({
            onConfirm: async () => {
                await diagnosisStorage.deleteMany(refIds);
                await loadDiagnosisHistory();
                setIsSelectionMode(false);
                setSelectedItems([]);
            },
            message: t('doYouWantDelete'),
        });
    };

    const handleCancel = () => {
        setIsSelectionMode(false);
        setSelectedItems([]);
    };

    const navigateToResult = (item: DiagnosisRecord) => {
        navigation.navigate(SCREENS.RESULT_DIAGNOSIS, { image: item.imageUri, diagnosisResult: item.result });
    };

    return (
        <View style={styles.historyContainer}>
            <HistoryHeader
                isSelectionMode={isSelectionMode}
                selectedCount={selectedItems.length}
                onCancel={handleCancel}
                onDateRangeSelect={handleDateRangeSelect}
                dateRange={dateRange}
            />
            <FlatList
                data={diagnosisHistory}
                renderItem={({ item }) => (
                    <DiagnosisItem
                        item={item}
                        isSelectionMode={isSelectionMode}
                        isSelected={selectedItems.includes(item.result.refId)}
                        onLongPress={() => handleLongPress(item.result.refId)}
                        onSelect={() => handleSelect(item.result.refId)}
                        onPress={() => navigateToResult(item)}
                    />
                )}
                keyExtractor={item => item.result.refId}
                ListEmptyComponent={EmptyListComponent}
            />
            {isSelectionMode && (
                <View style={styles.deleteContainer}>
                    <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={() => {
                            handleDelete(selectedItems);
                        }}
                    >
                        <Image source={AppImages.ic_trash_bin} style={styles.trashIcon} resizeMode="contain" />
                        <Text style={styles.deleteText}>{t('delete')}</Text>
                    </TouchableOpacity>
                </View>
            )}

            <DeleteConfirmModal
                visible={visible}
                onClose={hide}
                onConfirm={handleConfirm}
                message={selectedItems.length > 1 ? 'areYouSureToDeleteMultiple' : 'areYouSureToDelete'}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    historyContainer: {
        flex: 1,
        marginHorizontal: responsive.widthPixel(16),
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
    deleteContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: AppColors.white,
        padding: responsive.heightPixel(16),
        borderTopWidth: 1,
        borderTopColor: AppColors.stroke,
        marginHorizontal: -responsive.widthPixel(16),
    },
    deleteButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: responsive.widthPixel(8),
    },
    trashIcon: {
        width: responsive.widthPixel(24),
        height: responsive.widthPixel(24),
    },
    deleteText: {
        ...Typography.bodyLargeMedium,
        color: AppColors.strong,
    },
}); 