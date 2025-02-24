import { useNavigation } from '@react-navigation/native';
import { useEffect } from 'react';
import { trackScreenView } from '../utils/analyticsHelper';

const useScreenTracking = () => {
  const navigation = useNavigation();

  useEffect(() => {
    const unsubscribe = navigation.addListener('state', async () => {
      const state = navigation.getState();
      if (!state) return;

      const route = state.routes[state.index]; // Lấy route hiện tại
      if (route) {
        await trackScreenView(route.name);
      }
    });

    return unsubscribe;
  }, [navigation]);
};

export default useScreenTracking;
