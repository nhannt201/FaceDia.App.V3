import axios, {
  AxiosInstance,
  AxiosError,
  InternalAxiosRequestConfig,
} from 'axios';
import { ApiError } from '../types/api.types';

const BASE_URL = 'https://api-v3.trungnhan.name.vn';
const API_KEY = 'detectAcneRandomFace2001VNZ';
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB in bytes

class BaseRequest {
  private instance: AxiosInstance;

  constructor() {
    this.instance = axios.create({
      baseURL: BASE_URL,
      headers: {
        Authorization: `Apikey ${API_KEY}`,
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
