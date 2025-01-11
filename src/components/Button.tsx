import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import { responsive } from '../utils/responsive';

interface ButtonProps {
    onPress: () => void;
    title: string;
    variant?: 'primary' | 'secondary';
    style?: ViewStyle;
    textStyle?: TextStyle;
    flex?: boolean;
    disabled?: boolean;
    buttonStyle?: ViewStyle;
    buttonTextStyle?: TextStyle;
}

const Button = ({
    onPress,
    title,
    variant = 'primary',
    style,
    textStyle,
    flex,
    disabled = false,
    buttonStyle,
    buttonTextStyle,
}: ButtonProps) => {
    return (
        <TouchableOpacity
            style={[
                styles.button,
                variant === 'primary' ? styles.primaryButton : styles.secondaryButton,
                flex && { flex: 1 },
                disabled && styles.disabledButton,
                style,
                buttonStyle,
            ]}
            onPress={onPress}
            disabled={disabled}
        >
            <Text
                style={[
                    styles.text,
                    variant === 'primary' ? styles.primaryText : styles.secondaryText,
                    disabled && styles.disabledText,
                    textStyle,
                    buttonTextStyle,
                ]}
            >
                {title}
            </Text>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    button: {
        paddingVertical: responsive.heightPixel(12),
        paddingHorizontal: responsive.widthPixel(16),
        borderRadius: 8,
        alignItems: 'center',
    },
    primaryButton: {
        backgroundColor: AppColors.primary,
    },
    secondaryButton: {
        backgroundColor: AppColors.white,
        borderWidth: responsive.widthPixel(1.5),
        borderColor: AppColors.stroke,
    },
    text: {
        ...Typography.bodyLargeMedium,
    },
    primaryText: {
        color: AppColors.white,

    },
    secondaryText: {
        color: AppColors.strong,
    },
    disabledButton: {
        opacity: 0.5,
        backgroundColor: AppColors.hintText,
    },
    disabledText: {
        color: AppColors.white,
    },
});

export default Button; 