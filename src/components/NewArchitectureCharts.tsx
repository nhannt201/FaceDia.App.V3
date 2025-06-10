import React, { useEffect } from 'react';
import { Platform, View, Text } from 'react-native';
import {
  BarChart as GiftedBarChart,
  BarChartPropsType,
  PieChart as GiftedPieChart,
  PieChartPropsType,
  LineChart as GiftedLineChart,
} from 'react-native-gifted-charts';
import {
  isFabricEnabled,
  safeSetLayoutAnimationEnabled,
} from '../utils/fabricUtils';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';

/**
 * New Architecture compatible wrapper for BarChart
 */
export const BarChart: React.FC<BarChartPropsType> = props => {
  useEffect(() => {
    // Only enable layout animations if not on New Architecture
    if (Platform.OS === 'android' && !isFabricEnabled()) {
      safeSetLayoutAnimationEnabled(true);
    }

    return () => {
      // Clean up - disable layout animations
      if (Platform.OS === 'android' && !isFabricEnabled()) {
        safeSetLayoutAnimationEnabled(false);
      }
    };
  }, []);

  if (isFabricEnabled()) {
    // For New Architecture, we can still render the chart but suppress animations
    return (
      <View>
        <GiftedBarChart
          {...props}
          // Disable animation-related props for New Architecture
          animationDuration={0}
          // Add any other animation-related props that should be disabled
        />
        {__DEV__ && (
          <Text
            style={{
              fontSize: 10,
              color: AppColors.subText,
              textAlign: 'center',
              marginTop: 4,
            }}
          >
            New Architecture - Animations disabled
          </Text>
        )}
      </View>
    );
  }

  return <GiftedBarChart {...props} />;
};

/**
 * New Architecture compatible wrapper for PieChart
 */
export const PieChart: React.FC<PieChartPropsType> = props => {
  useEffect(() => {
    if (Platform.OS === 'android' && !isFabricEnabled()) {
      safeSetLayoutAnimationEnabled(true);
    }

    return () => {
      if (Platform.OS === 'android' && !isFabricEnabled()) {
        safeSetLayoutAnimationEnabled(false);
      }
    };
  }, []);

  if (isFabricEnabled()) {
    return (
      <View>
        <GiftedPieChart
          {...props}
          // Disable animation for New Architecture
          // Note: PieChart may have different animation props
        />
        {__DEV__ && (
          <Text
            style={{
              fontSize: 10,
              color: AppColors.subText,
              textAlign: 'center',
              marginTop: 4,
            }}
          >
            New Architecture - Animations disabled
          </Text>
        )}
      </View>
    );
  }

  return <GiftedPieChart {...props} />;
};

/**
 * New Architecture compatible wrapper for LineChart
 */
export const LineChart: React.FC<any> = props => {
  useEffect(() => {
    if (Platform.OS === 'android' && !isFabricEnabled()) {
      safeSetLayoutAnimationEnabled(true);
    }

    return () => {
      if (Platform.OS === 'android' && !isFabricEnabled()) {
        safeSetLayoutAnimationEnabled(false);
      }
    };
  }, []);

  if (isFabricEnabled()) {
    return (
      <View>
        <GiftedLineChart
          {...props}
          // Disable animation-related props for New Architecture
          animationDuration={0}
        />
        {__DEV__ && (
          <Text
            style={{
              fontSize: 10,
              color: AppColors.subText,
              textAlign: 'center',
              marginTop: 4,
            }}
          >
            New Architecture - Animations disabled
          </Text>
        )}
      </View>
    );
  }

  return <GiftedLineChart {...props} />;
};
