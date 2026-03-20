/* eslint-disable no-bitwise */
import { NativeModules } from 'react-native';
import RNFS from 'react-native-fs';

// Lazy-load constants so the native bridge is ready when first accessed.
let _appKey: string;
let _prefix: string;
let _b64: string;
let _shift: number;
let _loaded = false;

function loadKeys() {
  if (_loaded) {
    return;
  }
  const provider = NativeModules.KeyProvider;
  const c = provider?.getConstants?.() ?? provider ?? {};
  _appKey = c.k;
  _prefix = c.p;
  _b64 = c.b;
  _shift = c.s;
  _loaded = true;
}

// ---------- Text encryption (AsyncStorage values) ----------

export function encryptText(text: string): string {
  loadKeys();
  const encoded = encodeURIComponent(text);
  const keyLen = _appKey.length;
  const result = new Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) {
    result[i] = String.fromCharCode(
      encoded.charCodeAt(i) ^ _appKey.charCodeAt(i % keyLen),
    );
  }
  return _prefix + btoa(result.join(''));
}

export function decryptText(cipher: string): string {
  loadKeys();
  if (!cipher.startsWith(_prefix)) {
    return cipher; // legacy unencrypted data
  }
  try {
    const decoded = atob(cipher.slice(_prefix.length));
    const keyLen = _appKey.length;
    const result = new Array(decoded.length);
    for (let i = 0; i < decoded.length; i++) {
      result[i] = String.fromCharCode(
        decoded.charCodeAt(i) ^ _appKey.charCodeAt(i % keyLen),
      );
    }
    return decodeURIComponent(result.join(''));
  } catch {
    return cipher;
  }
}

// ---------- File encryption (image files) ----------

function rotateBase64(input: string, shift: number): string {
  loadKeys();
  const len = input.length;
  const result = new Array(len);
  for (let i = 0; i < len; i++) {
    const ch = input[i];
    if (ch === '=' || ch === '\n' || ch === '\r') {
      result[i] = ch;
      continue;
    }
    const idx = _b64.indexOf(ch);
    if (idx === -1) {
      result[i] = ch;
      continue;
    }
    result[i] = _b64[(idx + shift + 64) % 64];
  }
  return result.join('');
}

export async function encryptImageFile(sourceUri: string): Promise<string> {
  const cleanPath = sourceUri.replace('file://', '');
  const encPath = cleanPath + '.enc';
  const base64 = await RNFS.readFile(cleanPath, 'base64');
  const encrypted = rotateBase64(base64, _shift);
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
  const base64 = rotateBase64(encrypted, -_shift);
  await RNFS.writeFile(tempPath, base64, 'base64');
  return 'file://' + tempPath;
}
