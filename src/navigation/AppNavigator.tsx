import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import SplashScreen from '../screens/SplashScreen';
import TabNavigator from './TabNavigator';
import CreateDiagnosisScreen from '../screens/CreateDiagnosis';

import { SCREENS } from './ScreenName.ts';
import PreviewImage from '../screens/PreviewImage.tsx';
import ResultDiagnosis from '../screens/ResultDiagnosis.tsx';


type RootStackParamList = {
    Splash: undefined;
    MainTab: undefined;
    CreateDiagnosis: undefined;
    PreviewImage: { image: string };
    ResultDiagnosis: { image: string, diagnosisResult: any };
};

const Stack = createStackNavigator<RootStackParamList>();

const AppNavigator: React.FC = () => {

    return (
        <Stack.Navigator
            initialRouteName={SCREENS.SPLASH}
            screenOptions={{
                headerShown: false,
            }}>
            <Stack.Screen name={SCREENS.SPLASH} component={SplashScreen} />
            <Stack.Screen name={SCREENS.MAIN_TAB} component={TabNavigator} />
            <Stack.Screen name={SCREENS.PREVIEW_IMAGE} component={PreviewImage} />
            <Stack.Screen name={SCREENS.CREATE_DIAGNOSIS} component={CreateDiagnosisScreen} />
            <Stack.Screen name={SCREENS.RESULT_DIAGNOSIS} component={ResultDiagnosis} />
        </Stack.Navigator>
    );
};

export default AppNavigator;
