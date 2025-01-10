import React from 'react';
import { View, Text, Image, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import AppImages from '../assets/images';
import { Typography } from '../constants/typography';
import { responsive } from '../utils/responsive';
import AppColors from '../constants/colors';
import { SafeAreaView } from 'react-native-safe-area-context';

const AboutScreen = () => {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Về ứng dụng</Text>
        <TouchableOpacity>
          <Image resizeMode="contain" source={AppImages.ic_share_app} style={styles.ic_share_app} />
        </TouchableOpacity>
      </View>
      <ScrollView>
        <Image
          source={AppImages.about_app}
          style={styles.image}
        />
        <View style={styles.content}>

          <Text style={styles.sectionTitle}>Giới thiệu</Text>
          <Text style={styles.sectionText}>
            FaceDia là ứng dụng giúp chuẩn đoán, phân thích và nhận dạng các loại mụn có trên da mặt và đề xuất các giải pháp cho người dùng
          </Text>

          <Text style={styles.sectionTitle}>Bảo mật - Quyền riêng tư</Text>
          <Text style={styles.sectionText}>
            Chúng tôi đặt quyền riêng tư của người dùng lên hàng đầu. Ảnh của bạn sẽ được mã hoá và gửi ảnh đến máy chủ để phân tích, các dữ liệu được giữ lại để cải thiện chất lượng sản phẩm.
          </Text>
          <Text style={styles.sectionText}>
            Thông tin của bạn được bảo mật và chỉ dùng cho mục đích cải thiện dữ liệu chuẩn đoán.
          </Text>

          <View style={styles.versionContainer}>
            <Text style={styles.sectionTitle}>Thông tin ứng dụng</Text>
            <Text style={styles.versionText}>Phiên bản 1.1.1</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    padding: responsive.widthPixel(16),
  },
  image: {
    width: '100%',
    height: responsive.heightPixel(280),
  },
  sectionTitle: {
    ...Typography.bodyLargeSemiBold,

  },
  sectionText: {
    ...Typography.bodyLargeRead,
    marginTop: responsive.heightPixel(8),
    marginBottom: responsive.heightPixel(24),
  },
  versionText: {
    ...Typography.bodyLargeRead,
    color: AppColors.subText
  },
  version: {
    fontSize: 14,
    color: '#999',
    textAlign: 'right',
    marginTop: 20,
  },
  header: {
    height: responsive.heightPixel(64),
    paddingHorizontal: responsive.widthPixel(16),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    ...Typography.title2,
    color: AppColors.strong,
    flex: 1,
  },
  ic_share_app: {
    width: responsive.widthPixel(24),
    height: responsive.heightPixel(24),
  },
  versionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});

export default AboutScreen; 