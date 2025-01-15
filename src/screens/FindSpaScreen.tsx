import React from 'react';
import { View, Linking } from 'react-native';
import Button from '../components/Button';

const FindSpaScreen = () => {
  const openMap = () => {
    const url = 'https://www.google.com/maps/search/?api=1&query=spa';
    Linking.openURL(url);
  };

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      
      <Button title="Tìm Spa Gần Đây" onPress={openMap} />
    </View>
  );
};

export default FindSpaScreen; 