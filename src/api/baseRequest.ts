import axios, {
  AxiosInstance,
  AxiosError,
  InternalAxiosRequestConfig,
} from 'axios';
import { ApiError } from '../types/api.types';
import {
  getRemoteConfig,
  getValue,
} from '@react-native-firebase/remote-config';
import { getApp } from '@react-native-firebase/app';

const DEFAULT_BASE_URL = 'https://fadi.trungnhan.name.vn/';
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB in bytes

// Lấy API base URL từ Firebase Remote Config
const getBaseUrl = (): string => {
  try {
    const remoteConfig = getRemoteConfig(getApp());
    const baseUrl = getValue(remoteConfig, 'api_base_url').asString();
    return baseUrl || DEFAULT_BASE_URL;
  } catch {
    return DEFAULT_BASE_URL;
  }
};

// Lấy API key từ Firebase Remote Config
const getApiKey = (): string => {
  try {
    const remoteConfig = getRemoteConfig(getApp());
    const apiKey = getValue(remoteConfig, 'detect_api_key').asString();
    return apiKey || '';
  } catch {
    return '';
  }
};

class BaseRequest {
  private instance: AxiosInstance;

  constructor() {
    this.instance = axios.create({
      baseURL: getBaseUrl(),
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 60000, // timeout 60s cho mobile
      maxContentLength: MAX_FILE_SIZE,
      maxBodyLength: MAX_FILE_SIZE,
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    this.instance.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        // Lấy API key mới nhất từ Remote Config mỗi request
        const apiKey = getApiKey();
        config.headers.Authorization = `Apikey ${apiKey}`;

        if (config.data && config.data.size > MAX_FILE_SIZE) {
          return Promise.reject({
            status: 413,
            message: 'File size cannot exceed 20MB',
          });
        }
        return config;
      },
      (error: AxiosError) => {
        return Promise.reject(error);
      },
    );

    this.instance.interceptors.response.use(
      response => {
        return response;
      },
      (error: AxiosError<ApiError>) => {
        // console.log('error', error, error.status, error.code);
        if (error.code === 'ERR_FR_MAX_BODY_LENGTH_EXCEEDED') {
          return Promise.reject({
            status: 413,
            message: 'ERR_FR_MAX_BODY_LENGTH_EXCEEDED',
          });
        }
        if (error.code === 'ECONNABORTED') {
          return Promise.reject({
            status: 408,
            message: 'ECONNABORTED',
          });
        }
        if (error.code === 'ECONNABORTED') {
          return Promise.reject({
            status: 504,
            message: 'ECONNABORTED',
          });
        }
        if (error.code === 'ERR_BAD_RESPONSE') {
          return Promise.reject({
            status: 500,
            message: 'ERR_BAD_RESPONSE',
          });
        }
        if (error.code === 'ERR_CANCELED') {
          return Promise.reject({
            status: 408,
            message: 'ERR_CANCELED',
          });
        }

        const errorResponse: ApiError = {
          status: error.response?.status || 500,
          message:
            error.response?.data?.message || 'AN_UNEXPECTED_ERROR_OCCURRED',
          errors: error.response?.data?.errors,
        };
        return Promise.reject(errorResponse);
      },
    );
  }

  public getAxiosInstance(): AxiosInstance {
    return this.instance;
  }
}

export default new BaseRequest().getAxiosInstance();
