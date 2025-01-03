import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import SplashScreen from '../screens/SplashScreen';
import TabNavigator from './TabNavigator';


type RootStackParamList = {
    Splash: undefined;
    MainTab: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();

const AppNavigator: React.FC = () => {

    return (
        <Stack.Navigator 
            initialRouteName="Splash"
            screenOptions={{
                headerShown: false
            }}>
            <Stack.Screen name="Splash" component={SplashScreen} />
            <Stack.Screen name="MainTab" component={TabNavigator} />
        </Stack.Navigator>
    );
};

export default AppNavigator;