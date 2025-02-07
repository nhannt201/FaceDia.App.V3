import React from 'react';
import {View} from 'react-native';
import {BannerAd, BannerAdSize, TestIds} from 'react-native-google-mobile-ads';
import { responsive } from '../utils/responsive';
import AppConfig from '../constants/appConfig';

const adUnitId = __DEV__
  ? TestIds.BANNER
  : 'ca-app-pub-9135456019257946/1009589098';

const BannerAdComponent = () => {
  return (
    <View style={{marginBottom: responsive.heightPixel(24)}}>
      <BannerAd
        unitId={adUnitId}
        size={BannerAdSize.BANNER}
        requestOptions={{
          requestNonPersonalizedAdsOnly: true,
          keywords: AppConfig.adKeywords,
        }}
      />
    </View>
  );
};

export default BannerAdComponent;
