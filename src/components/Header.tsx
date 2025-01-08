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
}

const Header = ({ onBack, title, rightIcon }: HeaderProps) => {

    return (
        <View style={styles.header}>
            <TouchableOpacity onPress={onBack} style={styles.backButton}>
                <Image source={AppImages.ic_arrow_left} style={styles.icArrowLeft} />
            </TouchableOpacity>
            <Text style={[Typography.title2, { color: AppColors.strong }]}>{title}</Text>
            <View style={styles.rightIcon}>
                {rightIcon}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    rightIcon: {
        width: responsive.widthPixel(100),
        justifyContent: 'flex-end',
        flexDirection: 'row',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        paddingTop: 44,
    },
    backButton: {
        padding: 8,
        width: responsive.widthPixel(100),
        justifyContent: 'flex-start',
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