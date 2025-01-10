import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import AppImages from '../assets/images';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import { responsive } from '../utils/responsive';

interface HeaderProps {
    onBack: () => void;
    title: string;
    rightIcon?: React.ReactNode;
    widthIcon?: number;
}

const Header = ({ onBack, title, rightIcon, widthIcon = responsive.widthPixel(100) }: HeaderProps) => {

    return (
        <View style={styles.header}>
            <TouchableOpacity
                hitSlop={responsive.widthPixel(10)}
                onPress={onBack}
                style={[styles.backButton, { width: widthIcon }]}
            >
                <Image source={AppImages.ic_arrow_left} style={styles.icArrowLeft} />
            </TouchableOpacity>
            <Text style={styles.title}>{title}</Text>
            <View style={[styles.rightIcon, { width: widthIcon }]}>
                {rightIcon}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    rightIcon: {

        justifyContent: 'flex-end',
        flexDirection: 'row',
    },
    backButton: {
        justifyContent: 'flex-start',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: responsive.widthPixel(16),
        height: responsive.heightPixel(64),
    },
    title: {
        ...Typography.title2,
        color: AppColors.strong,
        flex: 1,
        textAlign: 'center',
    },
    icArrowLeft: {
        width: responsive.widthPixel(24),
        height: responsive.heightPixel(24),
    },
    guide: {
        color: AppColors.primary,
        width: responsive.widthPixel(100),
        textAlign: 'right',
    },
});

export default Header;