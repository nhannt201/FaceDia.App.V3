import { getApp } from '@react-native-firebase/app';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import logger from './logger';

type FirebaseEvent = 'screen_view' | 'custom_event' | string;

const app = getApp();
const analytics = getAnalytics(app);

/**
 * Track sự kiện chuyển màn hình
 * @param {string} screenName - Tên màn hình
 */
export const trackScreenView = async (screenName: string) => {
  try {
    await logEvent(analytics, 'screen_view' as FirebaseEvent, {
      screen_name: screenName,
      screen_class: screenName,
    });
    logger.debug(`Tracked screen: ${screenName}`);
  } catch (error) {
    logger.error('Error tracking screen:', error);
  }
};
