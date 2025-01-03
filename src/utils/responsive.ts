import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;
export const responsive = {
  wp,
  hp,
  fontSize: (size: number) => wp(size / 3.6 + '%'),
  spacing: (size: number) => wp(size / 3.6 + '%'),
  widthPixel: (size: number) => {
    const percentage = (size / BASE_WIDTH) * 100;
    return wp(percentage + '%');
  },
  heightPixel: (size: number) => {
    const percentage = (size / BASE_HEIGHT) * 100;
    return hp(percentage + '%');
  },
};
