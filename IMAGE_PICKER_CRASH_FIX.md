# Fix Native Crash - react-native-image-picker

## Vấn đề

**Crash trên Oppo A3x (Android 14, SDK 34)**

```
google::logging_fail() in libreactnative.so
com.imagepicker.ImagePickerModuleImpl.lambda$onAssetsObtained$0
```

### Nguyên nhân

1. **Callback được gọi sau khi component unmount**: Native callback từ ImagePicker được gọi sau khi component React đã unmount, gây crash khi cố gắng update state hoặc navigate.

2. **Race condition**: Người dùng có thể back ra khỏi màn hình trong khi ImagePicker đang mở, dẫn đến callback được gọi trên component đã không còn tồn tại.

3. **Navigation timing**: Navigate ngay sau khi nhận được callback có thể gây conflict với native bridge.

## Giải pháp đã áp dụng

### 1. Mounted State Tracking

```tsx
const isMountedRef = React.useRef(true);

// Cleanup on unmount
React.useEffect(() => {
  isMountedRef.current = true;
  return () => {
    isMountedRef.current = false;
    imageProcessedRef.current = false;
    console.log('[CreateDiagnosis] Component unmounted, cleanup complete');
  };
}, []);

// Reset on focus
useFocusEffect(
  React.useCallback(() => {
    imageProcessedRef.current = false;
    setIsCameraActive(true);
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []),
);
```

### 2. Multiple Mounted Checks

Kiểm tra mounted state ở nhiều điểm:
- Trước khi mở ImagePicker
- Sau khi ImagePicker trả về kết quả
- Trước khi xử lý file
- Trước khi navigate

```tsx
const selectImageFromGallery = async () => {
  // Check 1: Before launching picker
  if (!isMountedRef.current) {
    console.log('[ImagePicker] Component unmounted, skipping...');
    return;
  }

  const result = await launchImageLibrary({...});

  // Check 2: After picker returns
  if (!isMountedRef.current) {
    console.log('[ImagePicker] Component unmounted during picker, aborting...');
    imageProcessedRef.current = false;
    return;
  }

  // Process result...

  // Check 3: Before navigation
  if (!isMountedRef.current) {
    console.log('[ImagePicker] Component unmounted before navigation, aborting...');
    imageProcessedRef.current = false;
    return;
  }
};
```

### 3. Deferred Navigation

Delay navigation để đảm bảo native callback hoàn thành:

```tsx
const validateToContinue = async (imageUri: string) => {
  if (!isMountedRef.current) {
    console.log('[CreateDiagnosis] Component unmounted, skipping navigation');
    return;
  }

  try {
    setIsCameraActive(false);
    
    // Defer navigation to next tick
    setTimeout(() => {
      if (isMountedRef.current && navigation) {
        navigation.navigate(SCREENS.PREVIEW_IMAGE, {
          image: imageUri,
        });
      }
    }, 100); // Small delay to ensure native callback completes
  } catch (error) {
    console.error('[CreateDiagnosis] Navigation error:', error);
    imageProcessedRef.current = false;
    setIsCameraActive(true);
  }
};
```

### 4. Enhanced Error Handling

```tsx
try {
  const result = await launchImageLibrary({
    mediaType: 'photo',
    quality: 1,
    selectionLimit: 1,
    includeBase64: false,
    presentationStyle: 'fullScreen', // Prevent crash on some devices
  });

  // Handle all error cases
  if (result.didCancel) { ... }
  if (result.errorCode) { ... }
  if (!result.assets || result.assets.length === 0) { ... }
  
} catch (error) {
  console.error('[ImagePicker] Exception:', error);
  if (isMountedRef.current) {
    imageProcessedRef.current = false;
  }
}
```

### 5. Processing Flag Management

```tsx
// Set flag BEFORE launching picker
imageProcessedRef.current = true;

// Reset flag on all exit paths
if (result.didCancel) {
  imageProcessedRef.current = false;
  return;
}

if (result.errorCode) {
  imageProcessedRef.current = false;
  return;
}

// Keep flag set only for successful navigation
// Will be reset on screen focus
```

## Các cải tiến khác

1. **Logging**: Thêm logs chi tiết để debug
2. **presentationStyle**: Đặt `fullScreen` để tránh crash trên một số thiết bị
3. **Proper cleanup**: Đảm bảo cleanup đúng cách khi unmount
4. **Safe state updates**: Chỉ update state khi component còn mounted

## Test Cases

✅ Người dùng chọn ảnh bình thường
✅ Người dùng cancel ImagePicker
✅ Người dùng back ra ngoài khi ImagePicker đang mở
✅ ImagePicker trả về error
✅ Component unmount trong khi đang xử lý
✅ Navigation timing conflicts

## Kết quả

- ✅ Không còn crash khi callback được gọi sau unmount
- ✅ Navigation an toàn hơn với deferred execution
- ✅ Proper cleanup và error handling
- ✅ Tương thích với Android 14 SDK 34

## Files đã sửa

- `src/screens/CreateDiagnosis.tsx`

## Version

- Fixed: October 10, 2025
- React Native: 0.82.0
- react-native-image-picker: 8.2.1
