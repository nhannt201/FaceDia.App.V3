import { useTranslation } from 'react-i18next';
import LottieView from 'lottie-react-native';

interface DiagnosisAverageData {
  type: string;
  label: string;
  percent: number;
}

interface DiagnosisResult {
  average: DiagnosisAverageData[];
  details: { [key: string]: any[] };
}

interface DiagnosisRecord {
  timestamp: string;
  result: DiagnosisResult;
}

import React, { useState } from 'react';
import logger from '../utils/logger';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  NativeModules,
  Platform,
} from 'react-native';
import {
  BannerAd,
  BannerAdSize,
  TestIds,
} from 'react-native-google-mobile-ads';
import { responsive } from '../utils/responsive';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import {
  BarChart,
  PieChart,
  LineChart,
  BarChartPropsType,
  PieChartPropsType,
} from 'react-native-gifted-charts';
import { diagnosisStorage } from '../utils/diagnosisStorage';
import { HistoryHeader } from '../components/HistoryHeader';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getRemoteConfig,
  getValue,
} from '@react-native-firebase/remote-config';
import { getApp } from '@react-native-firebase/app';
import useScreenTracking from '../hooks/useScreenTracking';

interface AcneData {
  type: string;
  label: string;
  percent: number;
}

interface DiagnosisData {
  timestamp: string;
  result: {
    average: AcneData[];
  };
}

interface TrendChange {
  type: string;
  label: string;
  change: number;
}

const ACNE_COLORS: Record<string, string> = {
  munnotnang_munboc: AppColors.primary,
  mundautrang: AppColors.secondary,
  munmu: AppColors.success,
  munthit: AppColors.danger,
  muntrungca: AppColors.warning,
  muncam_munbanhon: AppColors.yellow,
  mundauden: AppColors.info,
  mundinhrau_daudinh: AppColors.hintText,
};

const windowWidth = Dimensions.get('window').width;
const containerPadding = responsive.widthPixel(32);
const chartWidth = windowWidth - containerPadding - responsive.widthPixel(32);

const bannerAdUnitId = __DEV__
  ? TestIds.BANNER
  : 'ca-app-pub-9135456019257946/1009589098';

// Get device locale
const getDeviceLocale = () => {
  const deviceLanguage =
    Platform.OS === 'ios'
      ? NativeModules.SettingsManager.settings.AppleLocale ||
        NativeModules.SettingsManager.settings.AppleLanguages[0]
      : NativeModules.I18nManager.localeIdentifier;

  return deviceLanguage;
};

const AnalysisScreen: React.FC = () => {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  // Control banner visibility: hidden by default until ad loads successfully
  const [isBannerVisible, setIsBannerVisible] = useState(false);

  const [dateRange, setDateRange] = useState<{ start: Date; end: Date }>({
    start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    end: new Date(),
  });
  const [localDiagnosisData, setLocalDiagnosisData] = useState<any[]>([]);
  const [filteredData, setFilteredData] = useState<any[]>([]);
  const [acneDataConfig, setAcneDataConfig] = React.useState<any[] | null>(
    null,
  );

  useScreenTracking();

  // Load data từ storage
  React.useEffect(() => {
    loadDiagnosisData();
  }, []);

  const loadDiagnosisData = async () => {
    try {
      setIsLoading(true);
      const results = await diagnosisStorage.getAll();
      // Filter out records with empty average arrays
      const records = Object.values(results);
      // filter(
      //   record => record.result?.average && record.result.average.length > 0,
      // );
      setLocalDiagnosisData(records);
      filterDataByDateRange(records, dateRange.start, dateRange.end);
    } catch (error) {
      logger.error('Error loading diagnosis data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Add getAcneData function
  const getAcneData = async () => {
    try {
      const remoteConfig = getRemoteConfig(getApp());
      const acneData = getValue(remoteConfig, 'acne_data').asString();
      const parsedData = JSON.parse(acneData);
      setAcneDataConfig(parsedData);
    } catch (error) {
      logger.error('Error loading acne data:', error);
    }
  };

  // Add getAcneName function
  const getAcneName = (acneType: string) => {
    if (acneDataConfig && acneDataConfig.length > 0) {
      const acne = acneDataConfig.find(
        (item: any) => item.acneType.toLowerCase() === acneType.toLowerCase(),
      );
      return acne?.data.name[t('language')] || acneType;
    }
    return acneType;
  };

  // Add useEffect for loading acne data
  React.useEffect(() => {
    getAcneData();
  }, []);

  // Hàm filter và tính toán lại data khi thay đổi ngày
  const filterDataByDateRange = (data: any[], start: Date, end: Date) => {
    const filtered = data.filter(item => {
      const itemDate = new Date(item.timestamp);
      return itemDate >= start && itemDate <= end;
    });
    setFilteredData(filtered);
  };

  // Tính toán average từ filtered data với xử lý trường hợp không có data
  const calculateAverages = (): AcneData[] => {
    if (!filteredData || filteredData.length === 0) {
      return [];
    }

    // Gom nhóm tất cả average từ các kết quả
    const allAverages = filteredData.flatMap(
      (item: DiagnosisData) => item.result?.average || [],
    );
    if (allAverages.length === 0) return [];

    // Tính trung bình theo type
    const groupedByType = allAverages.reduce((acc: any, curr: AcneData) => {
      if (!acc[curr.type]) {
        acc[curr.type] = {
          type: curr.type,
          label: curr.label,
          totalPercent: 0,
          count: 0,
        };
      }
      acc[curr.type].totalPercent += curr.percent;
      acc[curr.type].count += 1;
      return acc;
    }, {});

    // Chuyển đổi thành mảng và tính trung bình
    return Object.values(groupedByType).map((item: any) => ({
      type: item.type,
      label: getAcneName(item.type), // Update this line
      percent: item.totalPercent / item.count,
    }));
  };

  const handleDateRangeSelect = (start: Date, end: Date) => {
    setDateRange({ start, end });
    filterDataByDateRange(localDiagnosisData, start, end);
  };

  const averageData = calculateAverages();

  // Chuẩn bị và sắp xếp data cho bar chart
  const barData = averageData
    .map(avg => ({
      value: Math.round(avg.percent * 100),
      frontColor:
        ACNE_COLORS[avg.type as keyof typeof ACNE_COLORS] || AppColors.primary,
      topLabelComponent: () => (
        <Text style={styles.barLabel}>{Math.round(avg.percent * 100)}</Text>
      ),
      label: getAcneName(avg.type), // Update this line
    }))
    .sort((a, b) => b.value - a.value); // Sắp xếp giảm dần

  // Chuẩn bị và sắp xếp data cho pie chart tương tự
  const pieDataWithLegend = averageData
    .map(avg => ({
      value: Math.round(avg.percent * 100),
      text: `${Math.round(avg.percent * 100)}`,
      color:
        ACNE_COLORS[avg.type as keyof typeof ACNE_COLORS] || AppColors.primary,
      legendLabel: getAcneName(avg.type), // Update this line
    }))
    .sort((a, b) => b.value - a.value);

  // Điều chỉnh phân tích để phù hợp với thứ tự mới
  const getBarChartAnalysis = (data: any[]) => {
    if (data.length === 0) return '';

    const sortedData = [...data];
    const maxItem = sortedData[sortedData.length - 1];
    const minPercent = sortedData[0].value;
    const types = data.length;

    if (maxItem.value > 75) {
      // Đảm bảo truyền string thay vì React element
      return t('analysis.highestTypeNeedsFocus', {
        type: maxItem.label,
        value: maxItem.value,
      });
    } else if (maxItem.value - minPercent > 30) {
      return t('analysis.unevenDistribution');
    } else if (types >= 4) {
      return t('analysis.multipleTypes');
    } else {
      return t('analysis.evenDistribution');
    }
  };

  // Thêm lại hàm getPieChartAnalysis đã bị mất
  const getPieChartAnalysis = (data: any[]) => {
    if (data.length === 0) return '';

    const totalPercent = data.reduce((sum, item) => sum + item.value, 0);
    const avgPercent = totalPercent / data.length;

    if (avgPercent > 30) {
      return t('analysis.highAverageDistribution');
    } else if (avgPercent > 15) {
      return t('analysis.mediumAverageDistribution');
    } else {
      return t('analysis.lowAverageDistribution');
    }
  };

  // Tạo component chú thích riêng cho từng chart
  const renderChartLegend = (data: typeof averageData, sortedData: any[]) => (
    <View style={styles.chartLegendContainer}>
      {sortedData.map((sortedItem: any, index: number) => {
        const item = data.find(
          d =>
            d.label === sortedItem.label || d.label === sortedItem.legendLabel,
        );
        if (!item) return null;

        return (
          <View key={index} style={styles.legendItem}>
            <View
              style={[
                styles.legendColor,
                {
                  backgroundColor:
                    ACNE_COLORS[item.type as keyof typeof ACNE_COLORS] ||
                    AppColors.primary,
                },
              ]}
            />
            <Text style={styles.legendText}>{item.label}</Text>
          </View>
        );
      })}
    </View>
  );

  const getDetailedAnalysis = (
    data: Array<{ value: number; legendLabel?: string; color?: string }>,
  ) => {
    if (!data || data.length === 0) return '';

    const validData = data.filter(item => item.value && item.legendLabel);
    if (validData.length === 0) return '';

    const sortedData = [...validData].sort((a, b) => b.value - a.value);
    const highestAcne = sortedData[0];
    const lowestAcne = sortedData[sortedData.length - 1];

    if (!highestAcne.legendLabel || !lowestAcne.legendLabel) return '';

    return (
      <View style={styles.detailedAnalysisContainer}>
        <Text style={styles.detailedAnalysisTitle}>
          {t('analysis.detailedAnalysisTitle')}
        </Text>
        <Text style={styles.detailedAnalysisText}>
          •{' '}
          {t('analysis.highestType', {
            type: highestAcne.legendLabel,
            value: highestAcne.value,
          })
            .replace(
              highestAcne.legendLabel,
              `[c]${highestAcne.legendLabel}[/c]`,
            )
            .split(/\[c\]|\[\/c\]/)
            .map((text, i) =>
              i % 2 === 1 ? (
                <Text
                  key={i}
                  style={{ color: highestAcne.color || AppColors.primary }}
                >
                  {text}
                </Text>
              ) : (
                text
              ),
            )}
          {highestAcne.legendLabel !== lowestAcne.legendLabel && (
            <>
              {'\n'}•{' '}
              {t('analysis.lowestType', {
                type: lowestAcne.legendLabel,
                value: lowestAcne.value,
              })
                .replace(
                  lowestAcne.legendLabel,
                  `[c]${lowestAcne.legendLabel}[/c]`,
                )
                .split(/\[c\]|\[\/c\]/)
                .map((text, i) =>
                  i % 2 === 1 ? (
                    <Text
                      key={i}
                      style={{ color: lowestAcne.color || AppColors.primary }}
                    >
                      {text}
                    </Text>
                  ) : (
                    text
                  ),
                )}
            </>
          )}
        </Text>

        <Text style={[styles.detailedAnalysisTitle, { marginTop: 16 }]}>
          {t('analysis.treatmentRecommendation')}
        </Text>
        <Text style={styles.detailedAnalysisText}>
          •{' '}
          {t('analysis.focusTreatment', {
            type: highestAcne.legendLabel,
          })
            .replace(
              highestAcne.legendLabel,
              `[c]${highestAcne.legendLabel}[/c]`,
            )
            .split(/\[c\]|\[\/c\]/)
            .map((text, i) =>
              i % 2 === 1 ? (
                <Text
                  key={i}
                  style={{ color: highestAcne.color || AppColors.primary }}
                >
                  {text}
                </Text>
              ) : (
                text
              ),
            )}
          {'\n'}• {t('analysis.maintainPrevention')}
          {'\n'}• {t('analysis.regularCheckup')}
        </Text>
      </View>
    );
  };

  const getTrendAnalysis = (data: DiagnosisRecord[]): string | null => {
    if (data.length < 2) return null;

    const recentData = [...data]
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, 5); // Lấy 5 kết quả gần nhất

    const firstAvg = recentData[recentData.length - 1]?.result?.average || [];
    const lastAvg = recentData[0]?.result?.average || [];

    const changes: TrendChange[] = lastAvg
      .map(current => {
        const previous = firstAvg.find(item => item.type === current.type);
        if (!previous) return null;

        const change = current.percent - previous.percent;
        return {
          type: current.type,
          label: getAcneName(current.type),
          change: change * 100, // Convert to percentage
        };
      })
      .filter((item): item is TrendChange => item !== null);

    if (changes.length === 0) return null;

    // Lọc ra những thay đổi đáng kể (>5%)
    const significantChanges = changes.filter(
      item => Math.abs(item.change) > 5,
    );

    if (significantChanges.length === 0) {
      return t('analysis.stableTrend');
    }

    const trendText = significantChanges
      .map(item => {
        const trend =
          item.change > 0 ? t('analysis.increase') : t('analysis.decrease');
        return `${item.label} ${trend} ${Math.abs(Math.round(item.change))}%`;
      })
      .join(', ');

    return t('analysis.recentTrend', { trend: trendText });
  };

  // Sửa lại hàm calculateTrendData
  const calculateTrendData = () => {
    if (!filteredData || filteredData.length === 0) return [];

    // Tính total details cho mỗi record và tìm max làm chuẩn
    const dataPoints = filteredData.map(item => {
      const { details = [], average = [] } = item.result || {};
      return {
        date: new Date(item.timestamp),
        totalDetails: average?.length > 0 ? details?.length : 0,
      };
    });

    // Tìm record có số details lớn nhất để làm chuẩn 100%
    const maxDetails = Math.max(...dataPoints.map(point => point.totalDetails));

    if (maxDetails === 0) return [];

    // Map data về dạng phần trăm dựa trên giá trị max
    return dataPoints
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .map(point => ({
        value: Math.floor((point.totalDetails / maxDetails) * 100), // Quy đổi về tỷ lệ phần trăm
        label: point.date.toLocaleDateString(getDeviceLocale(), {
          day: '2-digit',
          month: '2-digit',
        }),
        labelComponent: () => (
          <Text
            style={[
              styles.xAxisLabel,
              {
                transform: [{ rotate: '45deg' }],
              },
            ]}
          >
            {point.date.toLocaleDateString(getDeviceLocale(), {
              day: '2-digit',
              month: '2-digit',
            })}
          </Text>
        ),
      }));
  };

  // Tạo props cho bar chart
  const barChartConfig: BarChartPropsType = {
    data: barData,
    width: chartWidth,
    height: responsive.heightPixel(200),
    spacing: responsive.widthPixel(16),
    barWidth: responsive.widthPixel(25),
    hideRules: true,
    xAxisThickness: 0, // Ẩn trục x
    yAxisThickness: 1,
    xAxisColor: 'transparent', // Ẩn màu trục x
    yAxisColor: AppColors.stroke,
    yAxisTextStyle: styles.chartText,
    maxValue: 100,
    barBorderRadius: 4,
    hideAxesAndRules: false, // Hiển thị trục
    xAxisLabelTextStyle: { height: 0 },
    noOfSections: 4, // Số đoạn chia trục y
  };

  // Tạo props cho pie chart
  const pieChartConfig: PieChartPropsType = {
    data: pieDataWithLegend,
    donut: true,
    radius: chartWidth / 3,
    innerRadius: chartWidth / 6,
    showText: true,
    textColor: AppColors.white,
    textSize: 12,
    showValuesAsLabels: true,
    centerLabelComponent: () => (
      <View>
        <Text style={[styles.centerLabel, { color: AppColors.subText }]}>
          {t('analysis.total')}
        </Text>
        <Text style={[styles.centerValue, { color: AppColors.primary }]}>
          {filteredData.length}
        </Text>
      </View>
    ),
  };
  return (
    <SafeAreaView
      style={styles.container}
      edges={['left', 'right', 'top']} // Chỉ áp dụng SafeArea cho các cạnh trái, phải, trên
    >
      <View style={[styles.header, { backgroundColor: AppColors.white }]}>
        <Text style={styles.headerTitle}>{t('analysis.title')}</Text>
      </View>

      <ScrollView style={styles.scrollContainer}>
        <View style={styles.chartsSection}>
          {/* History Section */}
          <View style={styles.chartWrapper}>
            <HistoryHeader
              isSelectionMode={false}
              selectedCount={0}
              onCancel={() => {}}
              onDateRangeSelect={handleDateRangeSelect}
              dateRange={dateRange}
            />
          </View>
          <View
            style={[
              styles.bannerContainer,
              !isBannerVisible && styles.bannerHidden,
            ]}
          >
            <BannerAd
              unitId={bannerAdUnitId}
              size={BannerAdSize.BANNER}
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

          {isLoading ? (
            <View style={styles.loadingContainer}>
              <LottieView
                source={require('../assets/animations/loading-data.json')}
                autoPlay
                loop
                style={styles.lottie}
              />
            </View>
          ) : (
            <>
              {/* Line Chart Section */}
              <View style={styles.chartWrapper}>
                <Text style={styles.chartTitle}>
                  {t('analysis.trendOverTime')}
                </Text>
                {calculateTrendData().length > 0 ? (
                  <>
                    <View style={styles.lineChartWrapper}>
                      <LineChart
                        data={calculateTrendData()}
                        height={220} // Tăng chiều cao chart
                        width={chartWidth}
                        spacing={responsive.widthPixel(45)}
                        initialSpacing={responsive.widthPixel(35)}
                        endSpacing={responsive.widthPixel(25)}
                        xAxisLabelsVerticalShift={responsive.heightPixel(-10)}
                        hideRules
                        yAxisThickness={1}
                        xAxisThickness={1}
                        color={AppColors.primary}
                        thickness={2}
                        startFillColor={`${AppColors.primary}40`}
                        endFillColor={`${AppColors.white}00`}
                        showVerticalLines
                        verticalLinesColor={`${AppColors.stroke}40`}
                        xAxisColor={AppColors.stroke}
                        yAxisColor={AppColors.stroke}
                        yAxisTextStyle={styles.chartText}
                        hideDataPoints={false}
                        dataPointsColor={AppColors.primary}
                        dataPointsRadius={3}
                        maxValue={100}
                        noOfSections={4}
                        yAxisLabelTexts={['0', '25', '50', '75', '100']}
                        rulesType="solid"
                        rulesColor={`${AppColors.stroke}20`}
                        focusEnabled={false}
                        hideAxesAndRules={false}
                        scrollToEnd={true}
                      />
                    </View>
                    {getTrendAnalysis(filteredData) && (
                      <Text style={[styles.analysisText, styles.trendAnalysis]}>
                        {getTrendAnalysis(filteredData)}
                      </Text>
                    )}
                  </>
                ) : (
                  <View style={styles.noDataContainer}>
                    <Text style={styles.noDataText}>
                      {t('analysis.noData')}
                    </Text>
                  </View>
                )}
              </View>

              {/* Bar Chart Section */}
              <View style={styles.chartWrapper}>
                <Text style={styles.chartTitle}>
                  {t('analysis.averageAcneRatio')}
                </Text>
                {barData.length > 0 ? (
                  <BarChart {...barChartConfig} />
                ) : (
                  <View style={styles.noDataContainer}>
                    <Text style={styles.noDataText}>
                      {t('analysis.noData')}
                    </Text>
                  </View>
                )}
                {barData.length > 0 && renderChartLegend(averageData, barData)}
                {barData.length > 0 && (
                  <>
                    <Text style={styles.analysisText}>
                      {getBarChartAnalysis(barData)}
                    </Text>
                    <Text style={styles.detailedAnalysis}>
                      {getDetailedAnalysis(
                        pieDataWithLegend.map(item => ({
                          ...item,
                          color: item.color,
                        })),
                      )}
                    </Text>
                  </>
                )}
              </View>

              {/* Pie Chart Section */}
              <View style={styles.chartWrapper}>
                <Text style={styles.chartTitle}>
                  {t('analysis.totalAcneDistribution')}
                </Text>
                {pieDataWithLegend.length > 0 ? (
                  <View style={styles.pieChartWrapper}>
                    <PieChart {...pieChartConfig} />
                  </View>
                ) : (
                  <View style={styles.noDataContainer}>
                    <Text style={styles.noDataText}>
                      {t('analysis.noData')}
                    </Text>
                  </View>
                )}
                {pieDataWithLegend.length > 0 && (
                  <>
                    {renderChartLegend(averageData, pieDataWithLegend)}
                    <Text style={styles.analysisText}>
                      {getPieChartAnalysis(pieDataWithLegend)}
                    </Text>
                  </>
                )}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

// Giữ lại styles cần thiết và xóa styles không sử dụng
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.white,
  },
  header: {
    height: responsive.heightPixel(64),
    paddingHorizontal: responsive.widthPixel(16),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.white,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.stroke,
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
  headerTitle: {
    ...Typography.title2,
    color: AppColors.strong,
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    backgroundColor: AppColors.light,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: responsive.heightPixel(24),
  },
  title: {
    ...Typography.title2,
    marginBottom: responsive.heightPixel(16),
    color: AppColors.primary,
    textAlign: 'center',
  },
  chartContainer: {
    marginBottom: responsive.heightPixel(24),
    paddingBottom: responsive.heightPixel(20), // Thêm padding bottom để tránh labels bị cắt
  },
  chartTitle: {
    ...Typography.bodyLargeSemiBold,
    marginBottom: responsive.heightPixel(8),
  },
  summaryContainer: {
    marginBottom: responsive.heightPixel(16),
    alignItems: 'center',
  },
  summaryTitle: {
    ...Typography.bodyLargeSemiBold,
    marginBottom: responsive.heightPixel(8),
  },
  trendContainer: {
    padding: responsive.widthPixel(12),
    backgroundColor: AppColors.light,
    borderRadius: 4,
    alignItems: 'center',
  },
  trendTitle: {
    ...Typography.bodyLargeSemiBold,
  },
  chartText: {
    ...Typography.bodySmallRegular,
    color: AppColors.subText,
    textAlign: 'right',
  },
  barLabel: {
    ...Typography.bodySmallRegular,
    color: AppColors.primary,
    fontSize: responsive.fontSize(10),
  },
  tooltip: {
    backgroundColor: AppColors.primary,
    padding: 8,
    borderRadius: 4,
    maxWidth: 150,
  },
  tooltipText: {
    ...Typography.bodySmallRegular,
    color: AppColors.white,
  },
  noDataContainer: {
    height: responsive.heightPixel(200),
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: AppColors.light,
    borderRadius: 8,
  },
  noDataText: {
    ...Typography.bodyLargeRegular,
    color: AppColors.subText,
  },
  legendContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: responsive.heightPixel(16),
    gap: responsive.widthPixel(12),
    paddingHorizontal: responsive.widthPixel(16),
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: responsive.widthPixel(16),
  },
  legendColor: {
    width: responsive.widthPixel(12),
    height: responsive.widthPixel(12),
    borderRadius: responsive.widthPixel(6),
    marginRight: responsive.widthPixel(8),
  },
  legendText: {
    ...Typography.bodySmallRegular,
    color: AppColors.subText,
  },
  pieChartWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: responsive.heightPixel(20),
  },
  centerLabel: {
    ...Typography.bodySmallRegular,
    color: AppColors.subText,
    textAlign: 'center',
  },
  centerValue: {
    ...Typography.bodyLargeSemiBold,
    color: AppColors.primary,
    textAlign: 'center',
  },
  unifiedLegendContainer: {
    marginVertical: responsive.heightPixel(16),
    padding: responsive.widthPixel(16),
    backgroundColor: AppColors.light,
    borderRadius: 8,
  },
  legendTitle: {
    ...Typography.bodyLargeSemiBold,
    marginBottom: responsive.heightPixel(8),
  },
  legendItemsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: responsive.widthPixel(12),
  },
  chartsContainer: {
    gap: responsive.heightPixel(24),
  },
  whiteSection: {
    backgroundColor: AppColors.light,
    paddingBottom: responsive.heightPixel(16),
    borderBottomWidth: 1,
    borderBottomColor: AppColors.stroke,
  },
  chartsSection: {
    backgroundColor: AppColors.light,
    flex: 1,
    paddingTop: responsive.heightPixel(16),
  },
  chartWrapper: {
    backgroundColor: AppColors.white,
    marginHorizontal: responsive.widthPixel(16),
    marginBottom: responsive.heightPixel(16),
    borderRadius: 8,
    padding: responsive.widthPixel(16),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    overflow: 'hidden', // Thêm để ngăn content bị tràn
  },
  chartLegendContainer: {
    backgroundColor: AppColors.hintBg,
    padding: responsive.widthPixel(12),
    borderRadius: 8,
    marginTop: responsive.heightPixel(16),
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: responsive.widthPixel(12),
  },
  analysisText: {
    ...Typography.bodySmallRegular,
    color: AppColors.subText,
    marginTop: responsive.heightPixel(16),
    paddingHorizontal: responsive.widthPixel(8),
    fontStyle: 'italic',
  },
  historyText: {
    ...Typography.bodySmallRegular,
    color: AppColors.subText,
    marginBottom: responsive.heightPixel(8),
  },
  detailedAnalysis: {
    ...Typography.bodySmallRegular,
    color: AppColors.strong,
    marginTop: responsive.heightPixel(16),
    padding: responsive.widthPixel(16),
    backgroundColor: AppColors.white,
    borderRadius: 8,
    lineHeight: responsive.heightPixel(24),
  },
  trendAnalysis: {
    ...Typography.bodySmallRegular,
    color: AppColors.subText,
    marginTop: responsive.heightPixel(12),
    padding: responsive.widthPixel(12),
    backgroundColor: AppColors.light,
    borderRadius: 8,
    fontStyle: 'italic',
  },
  detailedAnalysisContainer: {
    marginTop: responsive.heightPixel(16),
    backgroundColor: AppColors.white,
    borderRadius: 8,
  },
  detailedAnalysisTitle: {
    ...Typography.bodyLargeSemiBold,
    color: AppColors.strong,
    marginBottom: responsive.heightPixel(8),
  },
  detailedAnalysisText: {
    ...Typography.bodySmallRegular,
    color: AppColors.strong,
    lineHeight: responsive.heightPixel(24),
  },
  highlightText: {
    ...Typography.bodySmallRegular,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: responsive.heightPixel(400),
  },
  lottie: {
    width: responsive.widthPixel(400),
    height: responsive.heightPixel(400),
  },
  loadingText: {
    ...Typography.bodyLargeRegular,
    color: AppColors.subText,
    marginTop: responsive.heightPixel(16),
  },
  lineChartWrapper: {
    marginTop: responsive.heightPixel(16),
    alignItems: 'center',
    paddingBottom: responsive.heightPixel(20), // Thêm padding bottom
  },
  xAxisTextStyle: {
    ...Typography.bodySmallRegular,
    color: AppColors.subText,
    fontSize: responsive.fontSize(10),
    marginTop: responsive.heightPixel(15),
  },
  dataPointText: {
    ...Typography.bodySmallRegular,
    fontSize: responsive.fontSize(10),
    color: AppColors.strong,
  },
  xAxisLabel: {
    ...Typography.bodySmallRegular,
    color: AppColors.subText,
    fontSize: responsive.fontSize(10),
    width: responsive.widthPixel(50), // Tăng width cho label
    position: 'absolute',
    bottom: responsive.heightPixel(-20),
    left: responsive.widthPixel(-25),
    textAlign: 'center',
  },
});

export default AnalysisScreen;
