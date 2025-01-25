import React, { useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, Image, BackHandler } from 'react-native';
import { useTranslation } from 'react-i18next';
import Button from './Button';
import { responsive } from '../utils/responsive';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import AppImages from '../assets/images';

interface RateModalProps {
    visible: boolean;
    onClose: () => void;
    onSubmit: (isCorrect: boolean) => void;
}

const RateModal = ({ visible, onClose, onSubmit }: RateModalProps) => {
    const { t } = useTranslation();
    const [selectedOption, setSelectedOption] = useState<boolean | null>(null);

    React.useEffect(() => {
        const backAction = () => {
            onClose();
            return true;
        };

        const backHandler = BackHandler.addEventListener(
            'hardwareBackPress',
            backAction
        );

        return () => backHandler.remove();
    }, [onClose]);


    const handleSubmit = () => {
        if (selectedOption !== null) {
            onSubmit(selectedOption);
        }
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <TouchableOpacity 
                    style={styles.overlayTouchable} 
                    activeOpacity={1} 
                    onPress={onClose}
                >
                    <TouchableOpacity 
                        style={styles.modalContainer} 
                        activeOpacity={1}
                        onPress={(e) => e.stopPropagation()}
                    >
                        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                            <Text style={styles.closeText}>✕</Text>
                        </TouchableOpacity>

                        <Text style={styles.title}>{t('isThisResultCorrect')}</Text>

                        <View style={styles.optionsContainer}>
                            <TouchableOpacity
                                style={styles.option}
                                onPress={() => setSelectedOption(true)}
                            >
                                <View style={[styles.buttonContainer, selectedOption === true && styles.activeButton]}>
                                    <Image source={AppImages.like} resizeMode="contain" style={[styles.like, selectedOption === true && styles.activeIcon]} />
                                </View>
                                <Text style={[styles.optionText, selectedOption === true && styles.activeText]}>{t('right')}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.option}
                                onPress={() => setSelectedOption(false)}
                            >
                                <View style={[styles.buttonContainer, selectedOption === false && styles.activeButton]}>
                                    <Image source={AppImages.dislike} resizeMode="contain" style={[styles.like, selectedOption === false && styles.activeIcon]} />
                                </View>
                                <Text style={[styles.optionText, selectedOption === false && styles.activeText]}>{t('wrong')}</Text>
                            </TouchableOpacity>
                        </View>

                        <Button
                            variant="primary"
                            title={t('send_review')}
                            onPress={handleSubmit}
                            disabled={selectedOption === null}
                        />
                    </TouchableOpacity>
                </TouchableOpacity>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'flex-end',
    },
    overlayTouchable: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    modalContainer: {
        backgroundColor: 'white',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: responsive.widthPixel(16),
        paddingBottom: responsive.heightPixel(34),
    },
    closeButton: {
        alignSelf: 'flex-end',
        padding: responsive.widthPixel(8),
    },
    closeText: {
        fontSize: 20,
        color: AppColors.subText,
    },
    title: {
        ...Typography.title2,
        textAlign: 'center',
        marginBottom: responsive.heightPixel(40),
        color: AppColors.black
    },
    optionsContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: responsive.widthPixel(64),
        marginBottom: responsive.heightPixel(40),
    },
    option: {

        justifyContent: 'center',
        alignItems: 'center',
    },
    selectedOption: {
        backgroundColor: AppColors.primary,
    },
    optionText: {
        ...Typography.bodyLargeMedium,
        color: AppColors.strong,
    },
    submitButton: {
        marginTop: responsive.heightPixel(16),
    },
    like: {
        width: responsive.widthPixel(32),
        height: responsive.widthPixel(32),
    },
    buttonContainer: {
        borderRadius: responsive.widthPixel(32),
        padding: responsive.widthPixel(16),
        backgroundColor: '#F6F6F6',
        marginBottom: responsive.heightPixel(8),
    },
    activeButton: {
        backgroundColor: "#0568391A"
    },
    activeIcon: {
        tintColor: AppColors.primary
    },
    activeText: {
        color: AppColors.primary
    },
});

export default RateModal; 