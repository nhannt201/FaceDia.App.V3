import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, Ellipse, Mask, Rect } from 'react-native-svg';

const MaskOvalFace = () => (
  <Svg style={StyleSheet.absoluteFill}>
    <Defs>
      <Mask id="mask">
        <Rect x="0" y="0" width="100%" height="100%" fill="white" />
        <Ellipse cx="50%" cy="50%" rx="160" ry="220" fill="black" />
      </Mask>
    </Defs>
    <Rect
      x="0"
      y="0"
      width="100%"
      height="100%"
      fill="rgba(0, 0, 0, 0.5)"
      mask="url(#mask)"
    />
    <Ellipse
      cx="50%"
      cy="50%"
      rx="160"
      ry="220"
      stroke="white"
      strokeWidth="3"
      fill="transparent"
    />
  </Svg>
);

export default MaskOvalFace;
