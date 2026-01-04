import {
  getRemoteConfig,
  getValue,
} from '@react-native-firebase/remote-config';
import { getApp } from '@react-native-firebase/app';

const DEFAULT_CHAT_API_URL = 'https://fadi.trungnhan.name.vn/chat';
export const API_TIMEOUT = 60000; // 60 giây timeout

// Lấy Chat API URL từ Firebase Remote Config
const getChatApiUrl = (): string => {
  try {
    const remoteConfig = getRemoteConfig(getApp());
    const chatApiUrl = getValue(remoteConfig, 'chat_api_url').asString();
    return chatApiUrl || DEFAULT_CHAT_API_URL;
  } catch {
    return DEFAULT_CHAT_API_URL;
  }
};

interface ApiResponse {
  response: string;
  suggested_questions: string[];
}

// Lấy API token từ Firebase Remote Config
const getAuthToken = (): string => {
  try {
    const remoteConfig = getRemoteConfig(getApp());
    const token = getValue(remoteConfig, 'chat_api_token').asString();
    return token || '';
  } catch {
    return '';
  }
};

// Hàm gọi API chatbot
export const callChatApi = async (
  language: string,
  question: string,
): Promise<ApiResponse> => {
  const authToken = getAuthToken();
  const apiUrl = getChatApiUrl();

  const fetchPromise: Promise<ApiResponse> = fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify({ question, language: language ?? 'vi' }),
  }).then(async response => {
    if (!response.ok) {
      throw new Error('The bot is busy, please try again later');
    }
    const data = (await response.json()) as ApiResponse;
    return data;
  });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error('The bot is busy, please try again later')),
      API_TIMEOUT,
    ),
  );

  // Ensure the returned promise is typed as ApiResponse
  return Promise.race([fetchPromise, timeoutPromise]) as Promise<ApiResponse>;
};
