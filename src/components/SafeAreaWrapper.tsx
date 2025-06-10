import React from 'react';
import { Platform } from 'react-native';
import { SafeAreaView, Edge } from 'react-native-safe-area-context';

interface SafeAreaWrapperProps {
  children: React.ReactNode;
  style?: any;
  edges?: Edge[];
}

const SafeAreaWrapper: React.FC<SafeAreaWrapperProps> = ({
  children,
  style,
  edges = ['left', 'right', 'top'],
}) => {
  // Trên Android 15, sử dụng edges cụ thể để tránh bottom padding quá lớn
  // Trên iOS, sử dụng mặc định
  const safeEdges = Platform.OS === 'android' ? edges : undefined;

  return (
    <SafeAreaView style={style} edges={safeEdges}>
      {children}
    </SafeAreaView>
  );
};

export default SafeAreaWrapper;
