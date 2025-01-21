import React, { useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import AppImages from '../assets/images';
import { responsive } from '../utils/responsive';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import Button from './Button';
import { useTranslation } from 'react-i18next';

type DateRangePickerModalProps = {
    visible: boolean;
    onClose: () => void;
    onSelect: (startDate: Date, endDate: Date) => void;
    dateRange: { start: Date; end: Date };
};

const DateRangePickerModal: React.FC<DateRangePickerModalProps> = ({ visible, onClose, onSelect, dateRange }) => {
    const { t } = useTranslation();
    const [startDate, setStartDate] = useState(dateRange.start);
    const [endDate, setEndDate] = useState(dateRange.end);
    const [showStartPicker, setShowStartPicker] = useState(false);
    const [showEndPicker, setShowEndPicker] = useState(false);
    const [showError, setShowError] = useState<string | null>(null);

    const handleConfirm = () => {
        if (startDate > endDate) {
            setShowError(t('startDateGreaterThanEndDate'));
            return;
        }
        onSelect(startDate, endDate);
        onClose();
    };

    return (
        <Modal
            transparent={true}
            visible={visible}
            onRequestClose={onClose}
        >
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' }}>
                <View style={{ width: "90%", backgroundColor: 'white', padding: 20, borderRadius: 10 }}>
                    <View style={styles.header} >
                        <View style={styles.headerLeft} />
                        <Text style={styles.headerTitle}>{t('selectDateRange')}</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Image source={AppImages.ic_close} style={styles.closeButton} />
                        </TouchableOpacity>
                    </View>
                    <View>

                        <View>

                            <Text style={styles.title}>{t('startDate')}</Text>
                            <TouchableOpacity style={styles.datePicker} onPress={() => setShowStartPicker(true)}>
                                <Text>{startDate.toLocaleDateString()}</Text>
                            </TouchableOpacity>
                        </View>
                        <View>
                            <Text style={styles.title}>{t('endDate')}</Text>
                            <TouchableOpacity style={styles.datePicker} onPress={() => setShowEndPicker(true)}>
                                <Text>{endDate.toLocaleDateString()}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>


                    {showStartPicker && (
                        <DateTimePicker
                            value={startDate}
                            mode="date"
                            display="default"
                            maximumDate={endDate}
                            onChange={(event, date) => {
                                setShowStartPicker(false);
                                if (date) {
                                    setStartDate(date);
                                    setShowError(null);
                                }
                            }}
                        />
                    )}

                    {showEndPicker && (
                        <DateTimePicker
                            value={endDate}
                            mode="date"
                            display="default"
                            maximumDate={new Date()}
                            onChange={(event, date) => {
                                setShowEndPicker(false);
                                if (date) {
                                    setEndDate(date);
                                    setShowError(null);
                                }

                            }}
                        />
                    )}
                    {showError && (
                        <Text style={styles.error}>{showError}</Text>
                    )}
                    <View style={styles.buttonContainer}>

                        <Button
                            variant="secondary"
                            style={styles.button}
                            title={t('close')} onPress={onClose} />
                        <Button
                            variant="primary"
                            style={styles.button}
                            title={t('confirm')} onPress={handleConfirm} />
                    </View>

                </View>
            </View>
        </Modal>
    );
};


const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    content: {
        backgroundColor: 'white',
        marginTop: 'auto',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '70%',
    },
    button: {
        flex: 1,
    },
    guideContainer: {
        paddingHorizontal: responsive.widthPixel(20),

    },
    title: {
        ...Typography.bodyLargeSemiBold,
        color: AppColors.strong,
        marginVertical: responsive.heightPixel(8),
    },
    item: {
        ...Typography.bodyLargeRead,
        color: AppColors.strong,
    },
    itemLabel: {
        ...Typography.bodyLargeMedium,
        color: AppColors.strong,
    },

    closeButton: {
        width: responsive.widthPixel(24),
        height: responsive.heightPixel(24),
        padding: responsive.widthPixel(10),
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: responsive.heightPixel(16),
    },
    headerTitle: {
        ...Typography.title2,
        color: AppColors.strong,
        flex: 1,
        textAlign: 'center',
    },
    error: {
        marginTop: responsive.heightPixel(8),
        ...Typography.bodySmallRegular,
        color: AppColors.danger,
        marginBottom: responsive.heightPixel(16),
    },
    headerLeft: {
        width: responsive.widthPixel(24),
        height: responsive.heightPixel(24),

    },

    datePicker: {
        borderWidth: 1,
        borderColor: AppColors.stroke,
        borderRadius: responsive.widthPixel(10),
        padding: responsive.widthPixel(10),
    },
    buttonContainer: {
        flexDirection: 'row',
        gap: responsive.widthPixel(12),
        marginTop: responsive.heightPixel(20),
    },

});

export default DateRangePickerModal; 