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

export interface AcneData {
    type: string;
    label: string;
    percent: number;
}

export interface DetailBox {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    data: AcneData[];
}

export interface ImageAnalysisResponse {
    refId: string;
    average: AcneData[];
    details: DetailBox[];
}

// Type cho image picker
export interface ImageFile {
    uri: string;
    type: string;
    name: string;
} 