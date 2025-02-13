import { createRef } from 'react';
import { NavigationContainerRef } from '@react-navigation/native';
import { ScreenNames } from './ScreenName';

export const navigationRef = createRef<NavigationContainerRef<any>>();

export function navigate(name: ScreenNames, params?: Record<string, any>) {
  navigationRef.current?.navigate(name, params);
}

export function goBack() {
  navigationRef.current?.goBack();
}
