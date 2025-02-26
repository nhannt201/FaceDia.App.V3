import { responsive } from './responsive';

export const TARGET_WIDTH = 800;
export const TARGET_HEIGHT = 600;
export const DISPLAY_WIDTH = responsive.widthPixel(375);
export const DISPLAY_HEIGHT = responsive.widthPixel(375);

interface AspectRatioResult {
  xOffset: number;
  yOffset: number;
  aspect: number;
}

export function calculateAspectAndOffset(
  sourceWidth: number,
  sourceHeight: number,
  destinationWidth: number,
  destinationHeight: number,
): AspectRatioResult {
  const widthAspect = destinationWidth / sourceWidth;
  const heightAspect = destinationHeight / sourceHeight;
  let xOffset = 0;
  let yOffset = 0;
  let aspect;

  if (heightAspect < widthAspect) {
    aspect = heightAspect;
    xOffset = (destinationWidth - sourceWidth * aspect) / 2;
  } else {
    aspect = widthAspect;
    yOffset = (destinationHeight - sourceHeight * aspect) / 2;
  }

  return { xOffset, yOffset, aspect };
}

export const transformCoordinates = (
  x: number,
  y: number,
  originalWidth: number,
  originalHeight: number,
) => {
  const { xOffset, yOffset, aspect } = calculateAspectAndOffset(
    originalWidth,
    originalHeight,
    TARGET_WIDTH,
    TARGET_HEIGHT,
  );

  // First transform from server coordinates back to original image coordinates
  const originalX = (x - xOffset) / aspect;
  const originalY = (y - yOffset) / aspect;

  // Then scale to display size
  return {
    x: (originalX / originalWidth) * DISPLAY_WIDTH,
    y: (originalY / originalHeight) * DISPLAY_HEIGHT,
  };
};
