import {TextStyle} from 'react-native';
import {responsive} from '../utils/responsive';
import AppColors from './colors';

export const FONTS = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  bold: 'Inter-SemiBold',
};

export const Typography = {
  bodySmallRegular: {
    fontSize: responsive.fontSize(13),
    fontFamily: FONTS.regular,
    fontWeight: '400',
    color: AppColors.subText,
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
    color: AppColors.textColor,
  } as TextStyle,
  bodyLarge: {
    fontSize: responsive.fontSize(15),
    fontFamily: FONTS.medium,
    fontWeight: '500',
    color: AppColors.textColor,
  } as TextStyle,

};
