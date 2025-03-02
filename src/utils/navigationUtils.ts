import { InteractionManager } from 'react-native';

export const safeNavigate = (
  navigation: any,
  routeName: string,
  params?: any,
) => {
  // Đảm bảo tất cả animations và interactions đã hoàn thành
  InteractionManager.runAfterInteractions(() => {
    navigation.navigate(routeName, params);
  });
};
