import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  BackHandler,
  ToastAndroid,
  Linking,
  Dimensions,
  Alert,
} from 'react-native';
import { DiagnosisList } from '../components/DiagnosisList';
import { HeaderHome } from '../components/HeaderHome';
import { NewDiagnosisButton } from '../components/NewDiagnosisButton';
import UpdateModal from '../components/UpdateModal';
import FeedbackModal from '../components/FeedbackModal';

import { StackNavigationProp } from '@react-navigation/stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppColors from '../constants/colors';
import { useTranslation } from 'react-i18next';
import {
  getRemoteConfig,
  setConfigSettings,
  getValue,
  fetchAndActivate,
} from '@react-native-firebase/remote-config';
import { getApp } from '@react-native-firebase/app';
import {
  getFirestore,
  collection,
  addDoc,
  serverTimestamp,
} from '@react-native-firebase/firestore';
import DeviceInfo from 'react-native-device-info';
import InAppReview from 'react-native-in-app-review';
import AppConfig from '../constants/appConfig';
import {
  BannerAd,
  BannerAdSize,
  TestIds,
} from 'react-native-google-mobile-ads';
import useScreenTracking from '../hooks/useScreenTracking';
import logger from '../utils/logger';

interface HomeScreenProps {
  navigation: StackNavigationProp<any>;
}

const bannerAdUnitId = __DEV__
  ? TestIds.BANNER
  : 'ca-app-pub-9135456019257946/1009589098';

const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const { t } = useTranslation();
  useScreenTracking();
  const backPressCount = useRef(0);
  const currentVersion = DeviceInfo.getVersion();

  const [isNewVersion, setIsNewVersion] = useState(false);
  const [loadingRate, setLoadingRate] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [isFeedbackModalVisible, setIsFeedbackModalVisible] = useState(false);
  const [loadingFeedback, setLoadingFeedback] = useState(false);

  // Control banner visibility: hidden by default until ad loads successfully
  const [isBannerVisible, setIsBannerVisible] = useState(false);

  useEffect(() => {
    const remoteConfig = getRemoteConfig(getApp());
    // Set minimum fetch interval to 0 to fetch every time
    setConfigSettings(remoteConfig, {
      minimumFetchIntervalMillis: 0,
    });
    const newVersion = getValue(remoteConfig, 'version').asString();
    // Only update state if newVersion exists, else assume no new version
    if (newVersion) {
      setIsNewVersion(newVersion !== currentVersion);
    } else {
      setIsNewVersion(false);
    }
  }, [currentVersion]);

  useEffect(() => {
    const backAction = () => {
      if (isSelectionMode) {
        setIsSelectionMode(false);
        return true;
      }

      backPressCount.current += 1;
      if (backPressCount.current === 1) {
        ToastAndroid.show(t('backToExit'), ToastAndroid.SHORT);
        setTimeout(() => {
          backPressCount.current = 0;
        }, 2000); // Reset count after 2 seconds
        return true; // Prevent default back action
      } else if (backPressCount.current === 2) {
        BackHandler.exitApp(); // Close the app
        return true; // Prevent default back action
      }
      return false; // Allow default back action
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove(); // Clean up the event listener
  }, [t, isSelectionMode]);

  useEffect(() => {
    const { width } = Dimensions.get('screen');
    const isLargeScreen = width >= 600;

    if (isLargeScreen) {
      Alert.alert(t('warning'), t('tabletWarning'), [
        { text: t('ok'), style: 'default' },
      ]);
    }
  }, [t]);

  const handleRateApp = async () => {
    const isAvailable = InAppReview.isAvailable();

    if (isAvailable) {
      setLoadingRate(true);
      setTimeout(() => {
        InAppReview.RequestInAppReview()
          .then(hasFlowFinishedSuccessfully => {
            logger.debug('InAppReview in android', hasFlowFinishedSuccessfully);
            if (hasFlowFinishedSuccessfully) {
              Linking.openURL(AppConfig.playStoreUrl);
            }
            setLoadingRate(false);
          })
          .catch(error => {
            logger.error(error);
            setLoadingRate(false);
          });
      }, 1000);
    } else {
      Linking.openURL(AppConfig.playStoreUrl);
    }
  };

  const handleOpenFeedback = () => {
    setIsFeedbackModalVisible(true);
  };

  const handleSubmitFeedback = async (feedback: string) => {
    try {
      setLoadingFeedback(true);
      const firestore = getFirestore(getApp());
      const deviceId = await DeviceInfo.getUniqueId();

      await addDoc(collection(firestore, 'feedback'), {
        text: feedback,
        deviceId: deviceId,
        appVersion: currentVersion,
        timestamp: serverTimestamp(),
      });

      setIsFeedbackModalVisible(false);
      ToastAndroid.show(t('feedbackSent'), ToastAndroid.SHORT);
    } catch (error) {
      logger.error('Error submitting feedback:', error);
      ToastAndroid.show(t('feedbackError'), ToastAndroid.SHORT);
    } finally {
      setLoadingFeedback(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'top']}>
      <HeaderHome
        onRateApp={handleRateApp}
        isLoading={loadingRate}
        onFeedback={handleOpenFeedback}
        isLoadingFeedback={loadingFeedback}
      />
      <View style={styles.body}>
        <NewDiagnosisButton navigation={navigation} />

        <View
          style={[
            styles.bannerContainer,
            !isBannerVisible && styles.bannerHidden,
          ]}
        >
          <BannerAd
            unitId={bannerAdUnitId}
            size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
            requestOptions={{ requestNonPersonalizedAdsOnly: true }}
            onAdLoaded={() => {
              setIsBannerVisible(true);
            }}
            onAdFailedToLoad={error => {
              setIsBannerVisible(false);
              logger.error('Banner ad failed to load', error);
            }}
          />
        </View>

        <DiagnosisList
          navigation={navigation}
          isSelectionMode={isSelectionMode}
          setIsSelectionMode={setIsSelectionMode}
        />
      </View>
      <UpdateModal
        visible={isNewVersion}
        onUpdate={async () => {
          const remoteConfig = getRemoteConfig();
          // Clear cache and fetch new values
          try {
            await fetchAndActivate(remoteConfig);
            const newVersion = getValue(remoteConfig, 'version').asString();
            setIsNewVersion(newVersion !== currentVersion);
          } catch (error) {
            logger.error('Error fetching remote config:', error);
          }
          handleRateApp();
        }}
        onClose={() => setIsNewVersion(false)}
      />
      <FeedbackModal
        visible={isFeedbackModalVisible}
        onClose={() => setIsFeedbackModalVisible(false)}
        onSubmit={handleSubmitFeedback}
        isLoading={loadingFeedback}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.white,
  },
  body: {
    flex: 1,
    backgroundColor: AppColors.white,
  },
  bannerContainer: {
    alignItems: 'center',
    marginBottom: 16, // reduce spacing to keep UI compact
    width: '100%',
  },
  bannerHidden: {
    height: 0,
    opacity: 0,
    overflow: 'hidden',
  },
});

export default HomeScreen;
