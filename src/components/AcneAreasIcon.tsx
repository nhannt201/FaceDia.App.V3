import React from 'react';
import { View, StyleSheet } from 'react-native';
import { responsive } from '../utils/responsive';
import AppColors from '../constants/colors';

type Props = {
    numberAreas: number;
};

export const AcneAreasIcon: React.FC<Props> = ({ numberAreas }) => {
    const getIconColor = (areas: number) => {
        if (areas === 0) {
            return AppColors.primary;
        }

        if (areas < 5) {
            return AppColors.yellow;
        }

        return AppColors.secondary;
    };

    return (
        <View
            style={[
                styles.acneAreasIcon,
                { backgroundColor: getIconColor(numberAreas) },
            ]}
        />
    );
};

const styles = StyleSheet.create({
    acneAreasIcon: {
        width: responsive.widthPixel(4),
        height: responsive.widthPixel(14),
        borderRadius: 8,
    },
}); 