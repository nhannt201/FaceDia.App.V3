import { responsive } from './responsive';

export const TARGET_WIDTH = 800;
export const TARGET_HEIGHT = 600;
export const DISPLAY_WIDTH = responsive.widthPixel(375);
export const DISPLAY_HEIGHT = responsive.widthPixel(375);

export const transformCoordinates = (x: number, y: number) => {
  return {
    x: (x / TARGET_WIDTH) * DISPLAY_WIDTH,
    y: (y / TARGET_HEIGHT) * DISPLAY_HEIGHT,
  };
};
