import { Dimensions } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const responsive = {
  wp,
  hp,
  screenWidth: SCREEN_WIDTH,
  screenHeight: SCREEN_HEIGHT,
  fontPixel: (size: number) => {
    const scale = SCREEN_WIDTH / BASE_WIDTH;
    const newSize = size * scale;
    return Math.round(newSize);
  },
  widthPixel: (size: number) => {
    const percentage = (size / BASE_WIDTH) * 100;
    return wp(percentage + '%');
  },
  heightPixel: (size: number) => {
    const percentage = (size / BASE_HEIGHT) * 100;
    return hp(percentage + '%');
  },
};
