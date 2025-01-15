import React, { useEffect, useRef } from 'react';
import { View, Text, Image, ScrollView, StyleSheet, TouchableOpacity, } from 'react-native';
import Button from '../components/Button';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '../components/Header';
import { responsive } from '../utils/responsive';
import AppImages from '../assets/images';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import { AcneAreasIcon } from '../components/AcneAreasIcon';
import CustomSwitch from '../components/CustomSwitch';
import { AcneData, ImageAnalysisResponse, AcneItemConfig } from '../types/api.types';
import { SCREENS } from '../navigation/ScreenName';
import RateModal from '../components/RateModal';
import Toast from 'react-native-toast-message';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import { useDeleteConfirm } from '../hooks/useDeleteConfirm';
import { diagnosisStorage } from '../utils/diagnosisStorage';
import ImageView from 'react-native-image-viewing';
import InfoModal, { InfoModalRef } from '../components/InfoModal';
import remoteConfig from '@react-native-firebase/remote-config';

interface ResultDiagnosisProps {
    route: {
        params: {
            image: string;
            diagnosisResult: ImageAnalysisResponse;
        };
    };
    navigation: any;
}

const ResultDiagnosis = ({ route, navigation }: ResultDiagnosisProps) => {
    const { t } = useTranslation();

    const { image, diagnosisResult } = route.params;
    const average = diagnosisResult.average;

    const [showDiagnosisArea, setShowDiagnosisArea] = React.useState(true);

    const [firstAcne, setFirstAcne] = React.useState<AcneData | null>(null);
    const [secondAcne, setSecondAcne] = React.useState<AcneData | null>(null);

    const [showRateModal, setShowRateModal] = React.useState(false);

    const { visible, show, hide, handleConfirm, message } = useDeleteConfirm();

    const [isImageZoomVisible, setIsImageZoomVisible] = React.useState(false);
    const [acneDataConfig, setAcneDataConfig] = React.useState<AcneItemConfig[] | null>(null);

    const modalRef = useRef<InfoModalRef>(null);
    const [modalVisible, setModalVisible] = React.useState(false);

    useEffect(() => {
        getAcneData();
    }, []);

    const getAcneData = async () => {
        const acneData = remoteConfig().getValue(`acne_data`).asString();
        setAcneDataConfig(JSON.parse(acneData));

    };

    const handleDelete = async (id: string) => {
        show({
            onConfirm: async () => {
                // Xử lý logic xóa ở đây
                console.log('Deleting item:', id);
                await diagnosisStorage.delete(id);
                backToMain();
            },
            message: t('doYouWantDelete'),
        });

    };

    const handleRate = () => {

        setShowRateModal(true);
    };

    const handleRateSubmit = (isCorrect: boolean) => {
        console.log('Rate submitted:', isCorrect);
        setShowRateModal(false);


        backToMain();
        Toast.show({
            type: 'success',
            text1: t('thankYouForRating'),
            position: 'bottom',
        });
    };

    const backToMain = () => {
        navigation.reset({
            index: 0,
            routes: [{ name: SCREENS.MAIN_TAB }],
        });
    };

    const handleShare = () => {
        console.log('share');
    };

    useEffect(() => {
        const findAcne = () => {
            if (!average || average.length === 0) {
                setFirstAcne(null);
                setSecondAcne(null);
                return;
            }
            const sortedAcne = [...average].sort((a, b) => b.percent - a.percent);
            setFirstAcne(sortedAcne[0]);
            setSecondAcne(sortedAcne.length > 1 ? sortedAcne[1] : null);
        };

        findAcne();
    }, [average]);



    const checkAcneExist = (acne: string) => {
        return acneDataConfig?.find((item: any) => item.acneName === acne);
    }

    const handleOpenModal = async (acne: string) => {
        try {

            const newData: AcneItemConfig | undefined = acneDataConfig?.find((item: any) => item.acneName === acne);
            modalRef.current?.updateModalData(newData ?? {
                acneName: '',
                data: {
                    name: '',
                    reason: [],
                    resolve: []
                }
            });
            setModalVisible(true);
        } catch (error) {
            console.error('Error:', error);
        }
    };

    const renderAcnePoints = () => {
        // if (!showDiagnosisArea || !diagnosisResult.average) return null;

        return diagnosisResult.details.map((point: any, index: any) => {
            // Giả sử point có dạng {x: number, y: number, confidence: number}
            const size = point.confidence * 30; // Kích thước điểm dựa vào độ tin cậy

            return (
                <View
                    key={index}
                    style={{
                        position: 'absolute',
                        left: point.x * responsive.widthPixel(375), // Nhân với kích thước ảnh
                        top: point.y * responsive.widthPixel(375),
                        width: size,
                        height: size,
                        borderRadius: size / 2,
                        backgroundColor: 'rgba(255, 255, 255, 0.5)',
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.8)',
                    }}
                />
            );
        });
    };

    return (
        <SafeAreaView style={styles.container}>
            <Header
                onBack={backToMain}
                title={t('resultDiagnosis')}
                widthIcon={responsive.widthPixel(50)}
                rightIcon={
                    <TouchableOpacity hitSlop={responsive.widthPixel(10)} onPress={handleShare}>
                        <Image source={AppImages.ic_share_app} resizeMode="contain" style={styles.shareButton} />
                    </TouchableOpacity>
                }
            />
            <ScrollView style={styles.container}>
                <View style={styles.imageContainer}>

                    <Image source={{ uri: image }} resizeMode="cover" style={styles.image} />
                    {renderAcnePoints()}
                    <TouchableOpacity onPress={() => setIsImageZoomVisible(true)} style={styles.zoomButtonContainer}>
                        <Image source={AppImages.ic_zoom_image} resizeMode="contain" style={styles.zoomButton} />
                    </TouchableOpacity>
                </View>
                <View style={styles.contentContainer}>


                    <View style={styles.switchContainer}>
                        <Text style={styles.resultTitle}>{t('showDiagnosisArea')} </Text>
                        <CustomSwitch
                            value={showDiagnosisArea}
                            onValueChange={setShowDiagnosisArea}
                            trackColor={{ false: AppColors.stroke, true: AppColors.primary }}
                            thumbColor={AppColors.white}
                        />
                    </View>

                    <View style={styles.resultContainer}>
                        <Text style={styles.resultTitle}>{t('result')}</Text>
                        <View style={styles.resultTextContainer}>
                            <AcneAreasIcon numberAreas={average.length} />
                            <Text style={styles.affectedText}>
                                {average.length} {t('acneAreas')}
                            </Text>
                        </View>
                    </View>
                    {firstAcne ? (
                        <Text>
                            <Text style={styles.conclusionText}>
                                {t('imageShowMatch')}
                            </Text>
                            <Text style={styles.percentText}>
                                100%
                            </Text>
                            <Text style={styles.conclusionText}>
                                {t('maybeYouHave')}
                            </Text>
                            <Text style={styles.percentText}>
                                {firstAcne?.label} ({(firstAcne?.percent * 100).toFixed(2)}%)

                            </Text>
                        </Text>
                    ) : (
                        <Text style={styles.conclusionText}>
                            {t('noAcne')}
                        </Text>
                    )}


                    <View style={styles.warningContainer}>
                        <Text style={styles.warningText}>
                            {t('warning')}
                        </Text>
                    </View>
                    {firstAcne && (
                        <View style={styles.conclusionContainer}>
                            <Text style={styles.resultTitle}>{t('conclusion')}</Text>
                            <Text>
                                <Text style={styles.conclusionText}>
                                    {t('possibleYouHave')}

                                </Text>
                                <Text style={styles.percentText}>

                                    {firstAcne?.label}
                                </Text>
                                <Text style={styles.conclusionText}>

                                    {t('and')}
                                </Text>
                                <Text style={styles.percentText}>
                                    {secondAcne?.label}.
                                </Text>
                            </Text>

                        </View>)}

                    {average.length > 0 && (
                        <View style={styles.typeContainer}>
                            <Text style={styles.typeTitle}>Thông tin các loại mụn</Text>
                            {average.map((item: any, index: any) => (
                                item.percent * 100 > 0.01 ? <View key={index} style={styles.typeRow}>
                                    <View style={styles.typeTextContainer}>
                                        <Text style={styles.conclusionText}>{item.label}</Text>
                                        {checkAcneExist(item.type) && <TouchableOpacity onPress={() => {
                                            handleOpenModal(item.type);
                                        }}

                                        >
                                            <Image source={AppImages.ic_info_circle} style={styles.infoIcon} resizeMode="contain" />
                                        </TouchableOpacity>}
                                    </View>
                                    <Text style={styles.percentText}>{(item.percent * 100).toFixed(2)}%</Text>
                                </View>
                                    : null
                            ))}
                        </View>
                    )}

                    <View style={styles.footer}>
                        <Button
                            variant="secondary"
                            title={t('delete')}
                            onPress={() => handleDelete(diagnosisResult.refId)}
                        />
                        <Button
                            variant="primary"
                            title={t('rate')}
                            onPress={handleRate}
                            flex
                        />
                    </View>
                </View>
            </ScrollView>
            <InfoModal
                ref={modalRef}
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
            />
            <RateModal
                visible={showRateModal}
                onClose={() => setShowRateModal(false)}
                onSubmit={handleRateSubmit}
            />
            <DeleteConfirmModal
                visible={visible}
                onClose={hide}
                onConfirm={handleConfirm}
                message={message}
            />
            <ImageView
                images={[{
                    uri: image
                }]}
                imageIndex={0}
                visible={isImageZoomVisible}
                onRequestClose={() => setIsImageZoomVisible(false)}
            />
            <Toast
                position='bottom'
                bottomOffset={20}
            />
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    imageContainer: {
        width: responsive.widthPixel(375),
        height: responsive.widthPixel(375),
    },
    image: {
        width: responsive.widthPixel(375),
        height: responsive.widthPixel(375),
    },
    switchContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: responsive.heightPixel(16),
    },
    resultContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        flex: 1,
    },
    resultTextContainer: {
        flex: 1,

        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
    },
    resultTitle: {
        flex: 1,
        ...Typography.bodyLargeSemiBold,
        marginBottom: responsive.heightPixel(8),

    },

    affectedText: {
        ...Typography.bodySmallRegular,

        textAlign: 'right',
        color: AppColors.strong,
        marginLeft: responsive.widthPixel(4),

    },
    conclusionContainer: {
    },
    conclusionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    conclusionText: {
        ...Typography.bodySmallRegular,
        color: AppColors.strong,
    },
    percentText: {
        ...Typography.bodySmallBold,
        color: AppColors.strong,
    },
    typeContainer: {
        marginTop: responsive.heightPixel(24),
    },
    typeTitle: {
        ...Typography.bodyLargeSemiBold,
        marginBottom: 8,
    },
    typeRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: responsive.heightPixel(14),
        borderBottomWidth: 0.5,
        borderBottomColor: AppColors.stroke,
    },
    buttonContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',

    },
    deleteButton: {
        flex: 1,
        marginRight: 8,
    },
    evaluateButton: {
        flex: 1,
        marginLeft: 8,
        backgroundColor: '#2E7D32',
    },
    footer: {
        marginTop: responsive.heightPixel(24),
        paddingBottom: responsive.heightPixel(32),
        flexDirection: 'row',

        gap: 12,
    },
    shareButton: {
        width: responsive.widthPixel(24),
        height: responsive.heightPixel(24),
    },
    contentContainer: {
        paddingHorizontal: responsive.widthPixel(16),
        paddingVertical: responsive.heightPixel(16),
    },
    warningContainer: {
        padding: responsive.widthPixel(12),
        borderRadius: 8,
        marginTop: responsive.heightPixel(12),
        marginBottom: responsive.heightPixel(24),
        alignItems: 'center',
        backgroundColor: "#F6F6F6",
        borderColor: AppColors.stroke,
        borderWidth: 1,
    },
    warningIcon: {
        width: responsive.widthPixel(24),
        height: responsive.widthPixel(24),
        marginRight: responsive.widthPixel(8),
    },
    warningText: {
        ...Typography.bodySmallRegular,
        flex: 1,
        color: AppColors.subText,
    },
    infoIcon: {
        width: responsive.widthPixel(16),
        height: responsive.widthPixel(16),
    },
    typeTextContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: responsive.widthPixel(8),

    },
    closeButton: {
        width: responsive.widthPixel(24),
        height: responsive.widthPixel(24),
        tintColor: AppColors.white,
        position: 'absolute',
        right: responsive.widthPixel(16),
        top: responsive.heightPixel(16),
        zIndex: 1000,

    },
    zoomButtonContainer: {
        position: 'absolute',
        right: responsive.widthPixel(16),
        bottom: responsive.heightPixel(16),
    },
    zoomButton: {
        width: responsive.widthPixel(40),
        height: responsive.widthPixel(40),
    },
});

export default ResultDiagnosis;
