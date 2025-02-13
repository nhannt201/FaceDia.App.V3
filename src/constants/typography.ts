import { TextStyle } from 'react-native';
import { responsive } from '../utils/responsive';
import AppColors from './colors';

export const FONTS = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  bold: 'Inter-SemiBold',
};

export const Typography = {
  title1Medium: {
    fontSize: responsive.fontSize(20),
    fontFamily: FONTS.medium,
    fontWeight: '500',
    color: AppColors.primary,
  } as TextStyle,
  title2: {
    fontSize: responsive.fontSize(17),
    fontFamily: FONTS.bold,
    fontWeight: '600',
    color: AppColors.primary,
  } as TextStyle,
  bodySmall: {
    fontSize: responsive.fontSize(13),
    fontFamily: FONTS.regular,
    fontWeight: '400',
    color: AppColors.strong,
  } as TextStyle,
  bodyLargeSemiBold: {
    fontSize: responsive.fontSize(15),
    fontFamily: FONTS.bold,
    fontWeight: '600',
    color: AppColors.strong,
  } as TextStyle,
  bodyLargeRead: {
    fontSize: responsive.fontSize(14),
    fontFamily: FONTS.regular,
    fontWeight: '400',
    color: AppColors.strong,
  } as TextStyle,
  bodyLargeMedium: {
    fontSize: responsive.fontSize(15),
    fontFamily: FONTS.medium,
    fontWeight: '500',
    color: AppColors.strong,
  } as TextStyle,
  bodyLargeRegular: {
    fontSize: responsive.fontSize(15),
    fontFamily: FONTS.regular,
    fontWeight: '400',
    color: AppColors.strong,
  } as TextStyle,
  bodySmallRegular: {
    fontSize: responsive.fontSize(14),
    fontFamily: FONTS.regular,
    fontWeight: '400',
    color: AppColors.primary,
  } as TextStyle,
  bodySmallMedium: {
    fontSize: responsive.fontSize(13),
    fontFamily: FONTS.medium,
    fontWeight: '500',
    color: AppColors.subText,
  } as TextStyle,
  bodySmallBold: {
    fontSize: responsive.fontSize(13),
    fontFamily: FONTS.bold,
    fontWeight: '600',
    color: AppColors.subText,
  } as TextStyle,
  tabBarLabel: {
    fontSize: responsive.fontSize(11),
    fontFamily: FONTS.regular,
    color: AppColors.subText,
    fontWeight: '400',
  } as TextStyle,
};
