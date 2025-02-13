import React, { useState } from 'react';
import { View } from 'react-native';
import {
  BannerAd,
  BannerAdSize,
  TestIds,
} from 'react-native-google-mobile-ads';
import { responsive } from '../utils/responsive';
import AppConfig from '../constants/appConfig';

const adUnitId = __DEV__
  ? TestIds.BANNER
  : 'ca-app-pub-9135456019257946/1009589098';

const BannerAdComponent = () => {
  const [adLoaded, setAdLoaded] = useState(false);

  return (
    <View
      style={{
        marginBottom: adLoaded ? responsive.heightPixel(24) : 0,
        alignItems: 'center',
      }}
    >
      <BannerAd
        unitId={adUnitId}
        size={BannerAdSize.BANNER}
        requestOptions={{
          requestNonPersonalizedAdsOnly: true,
          keywords: AppConfig.adKeywords,
        }}
        onAdLoaded={() => setAdLoaded(true)}
        onAdFailedToLoad={() => setAdLoaded(false)}
      />
    </View>
  );
};

export default BannerAdComponent;
