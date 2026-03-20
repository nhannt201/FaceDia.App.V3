/* eslint-disable no-bitwise */
import RNFS from 'react-native-fs';

const APP_KEY = 'FcDa@2025#SecureKey!Pr0tect';
const ENCRYPTED_PREFIX = 'ENC1:';

// ---------- Text encryption (AsyncStorage values) ----------

export function encryptText(text: string): string {
  const encoded = encodeURIComponent(text);
  const keyLen = APP_KEY.length;
  const result = new Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) {
    result[i] = String.fromCharCode(
      encoded.charCodeAt(i) ^ APP_KEY.charCodeAt(i % keyLen),
    );
  }
  return ENCRYPTED_PREFIX + btoa(result.join(''));
}

export function decryptText(cipher: string): string {
  if (!cipher.startsWith(ENCRYPTED_PREFIX)) {
    return cipher; // legacy unencrypted data
  }
  try {
    const decoded = atob(cipher.slice(ENCRYPTED_PREFIX.length));
    const keyLen = APP_KEY.length;
    const result = new Array(decoded.length);
    for (let i = 0; i < decoded.length; i++) {
      result[i] = String.fromCharCode(
        decoded.charCodeAt(i) ^ APP_KEY.charCodeAt(i % keyLen),
      );
    }
    return decodeURIComponent(result.join(''));
  } catch {
    return cipher;
  }
}

// ---------- File encryption (image files) ----------

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_SHIFT = 17;

function rotateBase64(input: string, shift: number): string {
  const len = input.length;
  const result = new Array(len);
  for (let i = 0; i < len; i++) {
    const ch = input[i];
    if (ch === '=' || ch === '\n' || ch === '\r') {
      result[i] = ch;
      continue;
    }
    const idx = B64.indexOf(ch);
    if (idx === -1) {
      result[i] = ch;
      continue;
    }
    result[i] = B64[(idx + shift + 64) % 64];
  }
  return result.join('');
}

export async function encryptImageFile(sourceUri: string): Promise<string> {
  const cleanPath = sourceUri.replace('file://', '');
  const encPath = cleanPath + '.enc';
  const base64 = await RNFS.readFile(cleanPath, 'base64');
  const encrypted = rotateBase64(base64, B64_SHIFT);
  await RNFS.writeFile(encPath, encrypted, 'utf8');
  await RNFS.unlink(cleanPath);
  return 'file://' + encPath;
}

export async function decryptImageToTemp(encUri: string): Promise<string> {
  const encPath = encUri.replace('file://', '');
  if (!encPath.endsWith('.enc')) {
    return encUri; // non-encrypted file
  }
  const fileName = encPath.split('/').pop()!.replace('.enc', '');
  const tempPath = `${RNFS.CachesDirectoryPath}/dec_${fileName}`;
  if (await RNFS.exists(tempPath)) {
    return 'file://' + tempPath;
  }
  const encrypted = await RNFS.readFile(encPath, 'utf8');
  const base64 = rotateBase64(encrypted, -B64_SHIFT);
  await RNFS.writeFile(tempPath, base64, 'base64');
  return 'file://' + tempPath;
}
