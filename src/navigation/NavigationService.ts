import { createRef } from 'react';
import { NavigationContainerRef } from '@react-navigation/native';
import { RootStackParamList } from '@/types';

export const navigationRef =
  createRef<NavigationContainerRef<RootStackParamList>>();

export function navigate<T extends keyof RootStackParamList>(
  name: T,
  ...args: RootStackParamList[T] extends undefined
    ? []
    : [params: RootStackParamList[T]]
) {
  (navigationRef.current?.navigate as Function)?.(name, ...args);
}

export function goBack() {
  navigationRef.current?.goBack();
}
