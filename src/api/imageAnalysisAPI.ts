import baseRequest from './baseRequest';
import {ImageAnalysisResponse, ImageFile} from '../types/api.types';

class ImageAnalysisAPI {
  public async analyzeImage(
    imageFile: ImageFile,
  ): Promise<ImageAnalysisResponse> {
    try {
      const formData = new FormData();
      formData.append('imageFile', {
        uri: imageFile.uri,
        type: imageFile.type,
        name: imageFile.name,
      });
      const response = await baseRequest.post<ImageAnalysisResponse>(
        '/devtest',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },

          onUploadProgress: progressEvent => {
            const percentCompleted = Math.round(
              (progressEvent.loaded * 100) /
                (progressEvent.total || progressEvent.loaded),
            );
            console.log('Upload progress:', percentCompleted);
          },
        },
      );
      // const response = await baseRequest.get<ImageAnalysisResponse>(
      //   '/products',
      // );
      // console.log(response.data, "response.data");
      

      if (!response.data) {
        throw new Error('can not get data from server');
      }

      const data = response.data;
      return data;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(error.message);
      }
      throw error;
    }
  }
}

export default new ImageAnalysisAPI();
