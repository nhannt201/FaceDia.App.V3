import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import imageAnalysisAPI from '../../api/imageAnalysisAPI';
import { ImageAnalysisResponse, ImageFile } from '../../types/api.types';

interface DiagnosisState {
    result: ImageAnalysisResponse | null;
    loading: boolean;
    error: string | null;
}

const initialState: DiagnosisState = {
    result: null,
    loading: false,
    error: null,
};

export const performDiagnosis = createAsyncThunk(
    'diagnosis/perform',
    async (imageFile: ImageFile, { rejectWithValue }) => {
        try {
            const response = await imageAnalysisAPI.analyzeImage(imageFile);
            console.log('Diagnosis response:', response);
            return response;
        } catch (error: any) {
            return rejectWithValue(
                error.message || 'Diagnosis failed'
            );
        }
    }
);

const diagnosisSlice = createSlice({
    name: 'diagnosis',
    initialState,
    reducers: {
        clearDiagnosis: (state) => {
            state.result = null;
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(performDiagnosis.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(performDiagnosis.fulfilled, (state, action) => {
                state.loading = false;
                state.result = action.payload.data;
                state.error = null;
            })
            .addCase(performDiagnosis.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });
    },
});

export const { clearDiagnosis } = diagnosisSlice.actions;
export default diagnosisSlice.reducer; 