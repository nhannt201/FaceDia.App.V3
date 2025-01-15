import React, { useCallback, useEffect, useState } from 'react';
import { View, Linking, PermissionsAndroid, Platform } from 'react-native';
import Button from '../components/Button';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import Geolocation from '@react-native-community/geolocation';
import { responsive } from '../utils/responsive';
import { useTranslation } from 'react-i18next';

const FindSpaScreen = () => {
  const [currentLocation, setCurrentLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const { t } = useTranslation();
  const requestLocationPermission = useCallback(async () => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: t('location_permission_title'),
          message: t('location_permission_message'),
          buttonNeutral: t('later'),
          buttonNegative: t('cancel'),
          buttonPositive: t('ok'),
        },
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } else {
      // Đối với iOS, quyền sẽ được yêu cầu tự động khi gọi Geolocation
      return true;
    }
  }, [t]);

  useEffect(() => {
    const getLocation = async () => {
      const hasPermission = await requestLocationPermission();
      if (hasPermission) {
        Geolocation.getCurrentPosition(info => {
          console.log(info);
          setCurrentLocation({ latitude: info.coords.latitude, longitude: info.coords.longitude });
        });
      }
    };

    getLocation();
  }, [requestLocationPermission]);

  const openMap = () => {
    const url = 'https://www.google.com/maps/search/?api=1&query=spa';
    Linking.openURL(url);
  };

  return (
    <View style={{ flex: 1 }}>
      <MapView
        style={{ flex: 1 }}
        provider={PROVIDER_GOOGLE}
        initialRegion={{
          latitude: currentLocation ? currentLocation.latitude : 37.78825,
          longitude: currentLocation ? currentLocation.longitude : -122.4324,
          latitudeDelta: 0.0922,
          longitudeDelta: 0.0421,
        }}
      >
        {currentLocation && (
          <Marker coordinate={currentLocation} title={t('your_location')} />
        )}

      </MapView>
      <View style={{ position: 'absolute', bottom: responsive.heightPixel(12), left: responsive.widthPixel(12), right: responsive.widthPixel(12) }}>
        <Button title={t('find_spa_nearby')} onPress={openMap} />
      </View>


    </View>
  );
};

export default FindSpaScreen; 