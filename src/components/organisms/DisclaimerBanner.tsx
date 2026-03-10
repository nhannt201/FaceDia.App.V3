import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Stethoscope } from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius } from '@/theme/spacing';
import { useTranslation } from 'react-i18next';

const DisclaimerBanner = () => {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.container}>
      <Stethoscope
        size={14}
        color={colors.disclaimerTitle}
        strokeWidth={1.8}
      />
      <Text style={styles.text}>{t('disclaimer.text')}</Text>
    </View>
  );
};

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      backgroundColor: colors.disclaimerBg,
      borderRadius: BorderRadius.sm,
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
    },
    text: {
      ...Typography.small,
      color: colors.disclaimerText,
      lineHeight: 16,
      flex: 1,
    },
  });

export default DisclaimerBanner;
