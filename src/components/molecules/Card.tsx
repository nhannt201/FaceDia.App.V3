import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius } from '@/theme/spacing';

interface CardProps {
  children: React.ReactNode;
  title?: string;
  onPress?: () => void;
  style?: import('react-native').ViewStyle;
}

const Card = ({ children, title, onPress, style }: CardProps) => {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      style={[styles.card, style]}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}>
      {title && <Text style={styles.title}>{title}</Text>}
      {children}
    </Container>
  );
};

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    title: {
      ...Typography.subtitle,
      color: colors.textPrimary,
      marginBottom: Spacing.md,
    },
  });

export default Card;
