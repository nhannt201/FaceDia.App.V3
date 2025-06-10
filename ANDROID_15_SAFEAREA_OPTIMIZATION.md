# SafeAreaView Optimization for Android 15

## Summary of Changes Made

### 1. CustomTabBar.tsx

- Added Platform and useSafeAreaInsets imports
- Added dynamic paddingBottom calculation for Android 15:
  ```tsx
  const paddingBottom =
    Platform.OS === 'android'
      ? Math.max(insets.bottom - 10, 8) // Giảm 10px từ safe area bottom, tối thiểu 8px
      : responsive.heightPixel(16);
  ```
- Updated tabBar style to use dynamic paddingBottom
- Removed static paddingBottom from styles

### 2. TabNavigator.tsx

- Added Platform and useSafeAreaInsets imports
- Added dynamic tabBarHeight calculation for Android 15:
  ```tsx
  const tabBarHeight =
    Platform.OS === 'android'
      ? Math.max(responsive.heightPixel(64) - 10, 50) // Giảm 10px cho Android
      : responsive.heightPixel(64);
  ```
- Updated tabBarStyle to use dynamic height

### 3. CreateDiagnosis.tsx

- Added Platform and useSafeAreaInsets imports
- Added edges prop to SafeAreaView: `edges={['left', 'right', 'top']}`
- Added dynamic footerPaddingBottom calculation:
  ```tsx
  const footerPaddingBottom =
    Platform.OS === 'android'
      ? Math.max(insets.bottom - 5, 15) // Giảm 5px từ safe area bottom, tối thiểu 15px
      : 20;
  ```
- Updated footer to use dynamic paddingBottom

### 4. PreviewImage.tsx

- Added Platform import and useSafeAreaInsets
- Added edges prop to SafeAreaView: `edges={['left', 'right', 'top']}`
- Added dynamic footerPaddingBottom calculation:
  ```tsx
  const footerPaddingBottom =
    Platform.OS === 'android'
      ? Math.max(insets.bottom - 8, 16) // Giảm 8px từ safe area bottom, tối thiểu 16px
      : 32;
  ```
- Updated footer to use dynamic paddingBottom

### 5. ChatBotScreen.tsx

- Added Platform import and useSafeAreaInsets
- Added edges prop to SafeAreaView: `edges={['left', 'right', 'top']}`
- Added dynamic inputPaddingBottom calculation:
  ```tsx
  const inputPaddingBottom =
    Platform.OS === 'android'
      ? Math.max(insets.bottom - 8, 10) // Giảm 8px từ safe area bottom, tối thiểu 10px
      : responsive.spacing(10);
  ```
- Updated inputContainer to use dynamic paddingBottom

### 6. ResultDiagnosis.tsx

- Added Platform import and useSafeAreaInsets
- Added edges prop to SafeAreaView: `edges={['left', 'right', 'top']}`
- Added dynamic footerPaddingBottom calculation:
  ```tsx
  const footerPaddingBottom =
    Platform.OS === 'android'
      ? Math.max(insets.bottom - 8, 16) // Giảm 8px từ safe area bottom, tối thiểu 16px
      : responsive.heightPixel(32);
  ```
- Updated footer to use dynamic paddingBottom

### 7. HomeScreen.tsx, AnalysisScreen.tsx, AboutScreen.tsx

- Already have edges prop configured: `edges={['left', 'right', 'top']}`
- No additional changes needed

### 8. SafeAreaWrapper.tsx (New Component)

- Created reusable wrapper component for consistent SafeAreaView handling
- Can be used in future screens for consistent behavior

## Benefits for Android 15

1. **Reduced Bottom Padding**: All screens now have optimized bottom padding that accounts for Android 15's larger safe area insets
2. **Consistent Experience**: All main screens use `edges={['left', 'right', 'top']}` to avoid bottom safe area issues
3. **Dynamic Adaptation**: Padding is calculated dynamically based on actual device safe area insets
4. **Minimum Guarantees**: Each screen has minimum padding values to ensure usability
5. **Platform Specific**: iOS behavior remains unchanged while Android gets optimized handling

## Test Recommendations

1. Test on Android 15 devices with different screen sizes
2. Verify that bottom elements are not too close to screen edge
3. Check that tab bar, input fields, and buttons are properly accessible
4. Ensure camera screen footer buttons are positioned correctly
5. Verify chat input area has appropriate spacing
6. Test result screen footer buttons positioning
