import React, { useCallback, useEffect, useState, useRef } from 'react';
import { View, Linking, PermissionsAndroid, Platform, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Button from '../components/Button';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import Geolocation from '@react-native-community/geolocation';
import { responsive } from '../utils/responsive';
import { useTranslation } from 'react-i18next';
import colors from '../constants/colors';
import { Typography } from '../constants/typography';

const FindSpaScreen = () => {
  const mapRef = useRef<MapView | null>(null);
  const [currentLocation, setCurrentLocation] = useState<{ latitude: number; longitude: number }>({ latitude: 21.0266468, longitude: 105.7703291 });
  const { t } = useTranslation();
  const [permissionDenied, setPermissionDenied] = useState(false);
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
      return true;
    }
  }, [t]);

  useEffect(() => {
    const getLocation = async () => {
      const hasPermission = await requestLocationPermission();
      if (hasPermission) {
        Geolocation.getCurrentPosition(info => {
          const newLocation = { latitude: info.coords.latitude, longitude: info.coords.longitude };
          setCurrentLocation(newLocation);
          mapRef?.current?.animateToRegion({
            ...newLocation,
            latitudeDelta: 0.0922,
            longitudeDelta: 0.0421,
          }, 1000);
        });
      } else {
        setPermissionDenied(true);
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
      {permissionDenied ? (
        <View style={{ padding: 20, flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={styles.text}>{t('location_permission_denied')}</Text>
          <TouchableOpacity onPress={requestLocationPermission}>
            <Text style={styles.requestPermission}>{t('request_permission')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <MapView
          ref={mapRef}
          style={{ flex: 1 }}
          provider={PROVIDER_GOOGLE}
          initialRegion={{
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
            latitudeDelta: 0.0922,
            longitudeDelta: 0.0421,
          }}
        >
          {currentLocation && (
            <Marker coordinate={currentLocation} title={t('your_location')} />
          )}
        </MapView>
      )}
      <View style={{ position: 'absolute', bottom: responsive.heightPixel(12), left: responsive.widthPixel(12), right: responsive.widthPixel(12) }}>
        <Button title={t('find_spa_nearby')} onPress={openMap} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  text: {
    ...Typography.bodySmall,
    color: colors.strong,
  },
  requestPermission: {
    ...Typography.bodySmall,
    color: colors.primary,
    fontSize: responsive.fontSize(16),
    fontWeight: 'bold',
    marginTop: responsive.heightPixel(12),
  },
});

export default FindSpaScreen; 