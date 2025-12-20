import baseRequest from './baseRequest';
import { ImageAnalysisResponse, ImageFile } from '../types/api.types';
import logger from '../utils/logger';

class ImageAnalysisAPI {
  public async wakeUp(signal?: AbortSignal): Promise<boolean> {
    try {
      const response = await baseRequest.post('/wakeUp', undefined, { signal });
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }
  public async analyzeImage(
    imageFile: ImageFile,
    signal?: AbortSignal,
  ): Promise<ImageAnalysisResponse> {
    try {
      const formData = new FormData();
      // React Native FormData expects an object with { uri, type, name } but
      // TypeScript's DOM lib typings don't include this overload. Cast to any.
      (formData as any).append('imageFile', {
        uri: imageFile.uri,
        type: imageFile.type,
        name: imageFile.name,
      });
      const response = await baseRequest.post<ImageAnalysisResponse>(
        '/detectAcne',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          signal,
          onUploadProgress: progressEvent => {
            const percentCompleted = Math.round(
              (progressEvent.loaded * 100) /
              (progressEvent.total || progressEvent.loaded),
            );
            logger.debug('Upload progress:', percentCompleted);
          },
        },
      );
      if (!response.data) {
        throw new Error('can not get data from server');
      }

      const data = response.data;
      return data;
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw error;
    }
  }
}

export default new ImageAnalysisAPI();
