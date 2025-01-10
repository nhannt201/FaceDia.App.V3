import baseRequest from './baseRequest';
import { ApiResponse, ImageAnalysisResponse, ImageFile } from '../types/api.types';

class ImageAnalysisAPI {
    public async analyzeImage(imageFile: ImageFile): Promise<ApiResponse<ImageAnalysisResponse>> {
        try {
            const formData = new FormData();
            // Tạo form data theo định dạng của React Native
            formData.append('imageFile', {
                uri: imageFile.uri,
                type: imageFile.type,
                name: imageFile.name,
            });
            const response = await baseRequest.post<ApiResponse<ImageAnalysisResponse>>(
                '/devtest',
                formData,
                {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                    },
                    // Thêm config để theo dõi upload progress (tùy chọn)
                    onUploadProgress: (progressEvent) => {
                        const percentCompleted = Math.round(
                            (progressEvent.loaded * 100) / (progressEvent.total || progressEvent.loaded)
                        );
                        console.log('Upload progress:', percentCompleted);
                    },
                }
            );

            // Kiểm tra response
            if (!response.data) {
                throw new Error('Không nhận được dữ liệu từ server');
            }

            console.log('response image analysis', response.data);
            return response.data;
        } catch (error) {
            if (error instanceof Error) {
                throw new Error(error.message);
            }
            throw error;
        }
    }
}

export default new ImageAnalysisAPI(); 