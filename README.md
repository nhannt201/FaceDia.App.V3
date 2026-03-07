# Acnoryx

**Offline acne scanner - privacy-first.**

A React Native mobile app that uses on-device ML models (YOLO ONNX detection + TFLite classification) to detect and classify acne types - entirely offline, with no data leaving your device.

## Features

- **100% Offline** - All inference runs on-device using ONNX Runtime Mobile and TFLite
- **Privacy-first** - No network calls, no tracking, no analytics
- **9 Acne Types** - Blackhead, Whitehead, Papule, Pustule, Nodule, Cyst, Dark Spot, Milia, Scar
- **Bilingual** - English and Vietnamese
- **Modern UI** - Glass morphism tab bar, atomic design architecture

## Tech Stack

- React Native 0.83 (New Architecture / Fabric)
- Redux Toolkit
- ONNX Runtime Mobile (detection model)
- TFLite (classification model)
- React Navigation v7
- i18next

## Getting Started

```sh
yarn install
yarn start
yarn android
```

## Project Structure

```
src/
  atoms/          # Basic UI building blocks
  molecules/      # Composite components
  organisms/      # Complex sections
  screens/        # Full screens
  services/       # ML inference, storage
  store/          # Redux store and slices
  navigation/     # Stack and tab navigators
  theme/          # Colors, typography, spacing
  i18n/           # English + Vietnamese
  types/          # TypeScript definitions
  utils/          # Responsive helpers
```

## Disclaimer

This application is for reference purposes only and does not replace professional medical advice. Please visit your nearest dermatology clinic for an accurate diagnosis.
