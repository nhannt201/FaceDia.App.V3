export interface ApiResponse<T = any> {
    status: number;
    data: T;
    message?: string;
}

export interface ApiError {
    status: number;
    message: string;
    errors?: Record<string, string[]>;
}

export interface ImageAnalysisResponse {
    // Định nghĩa response type theo API của bạn
    url?: string;
    analysis_result?: any;
}

// Type cho image picker
export interface ImageFile {
    uri: string;
    type: string;
    name: string;
} 