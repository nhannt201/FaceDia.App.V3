import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import {  ApiError } from '../types/api.types';

const BASE_URL = 'https://api-v3.trungnhan.name.vn';
const API_KEY = 'devtest';
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB in bytes

class BaseRequest {
    private instance: AxiosInstance;

    constructor() {
        this.instance = axios.create({
            baseURL: BASE_URL,
            headers: {
                'Authorization': `Apikey ${API_KEY}`,
                'Content-Type': 'multipart/form-data',
            },
            timeout: 30000, // timeout 30s cho mobile
            maxContentLength: MAX_FILE_SIZE,
            maxBodyLength: MAX_FILE_SIZE,
        });

        this.setupInterceptors();
    }

    private setupInterceptors(): void {
        this.instance.interceptors.request.use(
            (config: InternalAxiosRequestConfig) => {
                // Có thể thêm logic xử lý offline mode ở đây
                return config;
            },
            (error: AxiosError) => {
                return Promise.reject(error);
            }
        );

        this.instance.interceptors.response.use(
            (response) => {
                return response;
            },
            (error: AxiosError<ApiError>) => {
                // Xử lý lỗi kích thước file
                if (error.code === 'ERR_FR_MAX_BODY_LENGTH_EXCEEDED') {
                    return Promise.reject({
                        status: 413,
                        message: 'File size cannot exceed 20MB'
                    });
                }

                // Xử lý các lỗi phổ biến trong mobile
                if (!error.response) {
                    return Promise.reject({
                        status: 503,
                        message: 'Network error. Please check your connection.'
                    });
                }

                const errorResponse: ApiError = {
                    status: error.response?.status || 500,
                    message: error.response?.data?.message || 'An unexpected error occurred',
                    errors: error.response?.data?.errors
                };
                return Promise.reject(errorResponse);
            }
        );
    }

    public getAxiosInstance(): AxiosInstance {
        return this.instance;
    }
}

export default new BaseRequest().getAxiosInstance(); 