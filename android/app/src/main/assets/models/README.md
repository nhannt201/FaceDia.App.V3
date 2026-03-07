# Model Assets

Place encrypted model files here:

- `detection/model.onnx.enc` - YOLO detection model (encrypted)
- `classification/model.tflite.enc` - ResNet50 classification model (encrypted)

## Encrypting Models

Use the ModelEncryptTool to encrypt your plain model files before placing them here.
The tool is at: `android/app/src/main/java/com/fivecanh/acnoryx/ml/ModelEncryptTool.kt`

Models are encrypted with AES-256-GCM and key derived from app signing certificate,
so they can only be decrypted by this specific signed APK.
