import { createRef } from 'react';
import { NavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createRef<NavigationContainerRef<any>>();

export function navigate(name: string, params?: Record<string, any>) {
  (navigationRef.current as any)?.navigate(name, params);
}

export function goBack() {
  navigationRef.current?.goBack();
}
