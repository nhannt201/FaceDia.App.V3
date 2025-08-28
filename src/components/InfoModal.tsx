import React, { forwardRef, useImperativeHandle, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackHandler,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ImageView from 'react-native-image-viewing'; // new import

import AppImages from '../assets/images';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { AcneItemConfig } from '../types/api.types';
import { responsive } from '../utils/responsive';
import { SafeAreaView } from 'react-native-safe-area-context';

interface InfoModalProps {
  visible: boolean;
  onClose: () => void;
}

const parseBBCode = (text: string) => {
  const parts = text.split(
    /(\[list\].*?\[\/list\]|\[numbered\].*?\[\/numbered\]|\[item\].*?\[\/item\]|\[b\].*?\[\/b\]|\[i\].*?\[\/i\]|\[u\].*?\[\/u\]|\n)/g,
  );
  const listItems: React.ReactElement[] = [];

  parts.forEach((part, index) => {
    if (part.startsWith('[t]') && part.endsWith('[/t]')) {
      listItems.push(
        <Text
          key={index}
          style={[styles.item, { marginLeft: responsive.widthPixel(20) }]}
        >
          {part.slice(3, -4)}
        </Text>,
      );
    } else if (part.startsWith('[b]') && part.endsWith('[/b]')) {
      listItems.push(
        <Text
          key={index}
          style={[
            styles.itemLabel,
            {
              marginTop: responsive.widthPixel(8),
              marginBottom: responsive.widthPixel(4),
            },
          ]}
        >
          {part.slice(3, -4)}
        </Text>,
      );
    } else if (part.startsWith('[i]') && part.endsWith('[/i]')) {
      listItems.push(
        <Text key={index} style={[styles.item, { fontStyle: 'italic' }]}>
          {part.slice(3, -4)}
        </Text>,
      );
    } else if (part.startsWith('[u]') && part.endsWith('[/u]')) {
      listItems.push(
        <Text
          key={index}
          style={[styles.item, { textDecorationLine: 'underline' }]}
        >
          {part.slice(3, -4)}
        </Text>,
      );
    } else if (part === '\n') {
      listItems.push(
        <Text style={styles.item} key={index}>
          {'\n'}
        </Text>,
      );
    } else if (part !== '') {
      listItems.push(
        <Text style={styles.item} key={index}>
          {part}
        </Text>,
      );
    }
  });

  return listItems;
};

const InfoModal = (
  { visible, onClose }: InfoModalProps,
  ref: React.ForwardedRef<InfoModalRef>,
) => {
  const { t } = useTranslation();
  const [data, setData] = useState<AcneItemConfig | null>(null);
  const [zoomVisible, setZoomVisible] = useState(false); // new state

  React.useEffect(() => {
    const backAction = () => {
      onClose();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [onClose]);

  const updateModalData = (newData: AcneItemConfig) => {
    setData(newData);
  };

  useImperativeHandle(ref, () => ({
    updateModalData,
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.container}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          style={styles.content}
          activeOpacity={1}
          onPress={e => e.stopPropagation()}
        >
          {/* SafeAreaView bọc toàn bộ nội dung modal */}
          <SafeAreaView style={{ flex: 1, backgroundColor: AppColors.white }}>
            <View style={styles.header}>
              <Text style={styles.headerTitle}>
                {data?.data?.name?.[t('language')]}
              </Text>
              <TouchableOpacity onPress={onClose}>
                <Image source={AppImages.ic_close} style={styles.closeIcon} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={[styles.scrollView, { flex: 1 }]}
              contentContainerStyle={{ flexGrow: 1 }}
              showsVerticalScrollIndicator={false}
            >
              <View onStartShouldSetResponder={() => true}>
                <TouchableOpacity onPress={() => setZoomVisible(true)}>
                  <Image
                    source={{ uri: data?.imageLink }}
                    style={styles.image}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
                <View style={styles.guideContainer}>
                  <Text style={styles.sectionTitle}>{t('reason')}</Text>
                  {data?.data.reason[t('language')]?.map((item: string) =>
                    parseBBCode(item),
                  )}
                  <View style={styles.separator} />
                  <Text style={styles.sectionTitle}>{t('resolve')}</Text>
                  {data?.data.resolve[t('language')]?.map((item: string) =>
                    parseBBCode(item),
                  )}
                  <View style={styles.bottomPadding} />
                </View>
              </View>
            </ScrollView>
          </SafeAreaView>
        </TouchableOpacity>
      </TouchableOpacity>
      {/* New Image zoom viewer */}
      <ImageView
        images={[{ uri: data?.imageLink || '' }]}
        imageIndex={0}
        visible={zoomVisible}
        onRequestClose={() => setZoomVisible(false)}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  content: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: 0, // Loại bỏ bo tròn
    borderTopRightRadius: 0, // Loại bỏ bo tròn
    minHeight: '100%', // Full màn hình
    maxHeight: '100%', // Full màn hình
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: responsive.heightPixel(16),
    borderBottomWidth: 1,
    borderBottomColor: AppColors.stroke,
  },
  headerTitle: {
    flex: 1,
    ...Typography.bodyLargeSemiBold,
    color: AppColors.strong,
  },
  closeIcon: {
    width: responsive.widthPixel(24),
    height: responsive.widthPixel(24),
  },
  scrollView: {
    padding: responsive.widthPixel(16),
  },
  imageContainer: {
    padding: responsive.widthPixel(16),
    alignItems: 'center',
  },
  image: {
    width: responsive.widthPixel(200),
    height: responsive.heightPixel(180),
    alignSelf: 'center',
    borderRadius: responsive.widthPixel(12),
    marginBottom: responsive.heightPixel(24),
  },
  guideContainer: {
    paddingHorizontal: responsive.widthPixel(4),
  },
  sectionTitle: {
    ...Typography.bodyLargeSemiBold,
    color: AppColors.strong,
    marginBottom: responsive.heightPixel(12),
  },
  textSection: {
    marginBottom: responsive.heightPixel(16),
  },
  separator: {
    height: responsive.heightPixel(24),
  },
  bottomPadding: {
    height: responsive.heightPixel(32),
  },
  item: {
    ...Typography.bodySmallRegular,
    color: AppColors.strong,
    marginBottom: responsive.heightPixel(8),
    lineHeight: responsive.heightPixel(20),
  },
  itemLabel: {
    ...Typography.bodySmallBold,
    color: AppColors.strong,
    marginTop: responsive.heightPixel(12),
    marginBottom: responsive.heightPixel(4),
  },
});

export const useInfoModal = () => {
  const [data, setData] = useState<AcneItemConfig | null>(null);

  const setDataAcne = (newData: AcneItemConfig) => {
    setData(newData);
  };

  return { data, setDataAcne };
};

export type InfoModalRef = {
  updateModalData: (data: AcneItemConfig) => void;
};

export default forwardRef<InfoModalRef, InfoModalProps>(InfoModal);
