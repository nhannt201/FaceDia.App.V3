import firestore from '@react-native-firebase/firestore';
import remoteConfig from '@react-native-firebase/remote-config';
import React, { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import ImageView from 'react-native-image-viewing';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import ViewShot, { captureRef } from 'react-native-view-shot';
import AppImages from '../assets/images';
import { AcneAreasIcon } from '../components/AcneAreasIcon';
import Button from '../components/Button';
import CustomSwitch from '../components/CustomSwitch';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import DetailAreaModal from '../components/DetailAreaModal';
import Header from '../components/Header';
import InfoModal, { InfoModalRef } from '../components/InfoModal';
import RateModal from '../components/RateModal';
import AppColors from '../constants/colors';
import { Typography } from '../constants/typography';
import { useDeleteConfirm } from '../hooks/useDeleteConfirm';
import { SCREENS } from '../navigation/ScreenName';
import { AcneData, AcneItemConfig, ImageAnalysisResponse } from '../types/api.types';
import { diagnosisStorage } from '../utils/diagnosisStorage';
import { responsive } from '../utils/responsive';
import Share from 'react-native-share';
import RNPhotoManipulator from 'react-native-photo-manipulator';
import { getAcneAreaName } from '../utils/helpers';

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
    const viewRef = useRef<View>(null);
    const { image, diagnosisResult } = route.params;

    const [sortedAverage, setSortedAverage] = React.useState<AcneData[]>([]);
    const [showDiagnosisArea, setShowDiagnosisArea] = React.useState(true);

    const [firstAcne, setFirstAcne] = React.useState<AcneData | null>(null);
    const [secondAcne, setSecondAcne] = React.useState<AcneData | null>(null);

    const [showRateModal, setShowRateModal] = React.useState(false);

    const { visible, show, hide, handleConfirm, message } = useDeleteConfirm();

    const [isImageZoomVisible, setIsImageZoomVisible] = React.useState(false);
    const [acneDataConfig, setAcneDataConfig] = React.useState<AcneItemConfig[] | null>(null);

    const modalRef = useRef<InfoModalRef>(null);
    const [modalVisible, setModalVisible] = React.useState(false);

    const [details, setDetails] = React.useState<any[]>([]);

    const normalizedBoxHeight = 600; // Set the normalized box height
    const normalizedBoxWidth = 800; // Set the normalized box width
    const viewWidth = responsive.widthPixel(375); // Assuming this is the width of the image
    const viewHeight = responsive.widthPixel(375); // Assuming this is the height of the image

    const [detailModalVisible, setDetailModalVisible] = React.useState(false);
    const [croppedImage, setCroppedImage] = React.useState<string | null>(null);
    const [selectedAcneData, setSelectedAcneData] = React.useState<any | null>(null);

    useEffect(() => {
        getAcneData();
        setDetails(diagnosisResult.details);
    }, [diagnosisResult.details]);

    const getAcneData = async () => {
        const acneData = remoteConfig().getValue('acne_data').asString();
        const parsedData = JSON.parse(acneData);
        setAcneDataConfig(parsedData);
    };

    const handleDelete = async (id: string) => {
        show({
            onConfirm: async () => {
                await diagnosisStorage.delete(id);
                backToMain();
            },
            message: t('doYouWantDelete'),
        });

    };

    const handleRate = () => {

        setShowRateModal(true);
    };

    const handleRateSubmit = async (isCorrect: boolean) => {
        setShowRateModal(false);
        const refId = diagnosisResult.refId;
        Toast.show({
            type: 'success',
            text1: t('thankYouForRating'),
            position: 'bottom',
        });
        const ratingRef = firestore().collection('ratings').doc(refId);
        const doc = await ratingRef.get();

        if (!doc.exists) {
            // Nếu refId chưa tồn tại, thêm mới
            await ratingRef.set({
                correct: isCorrect,
            });
        } else {
            // Nếu refId đã tồn tại, cập nhật
            await ratingRef.update({
                correct: isCorrect,
            });
        }

        // setTimeout(() => {
        //     backToMain();
        // }, 1200);


    };

    const backToMain = useCallback(() => {
        navigation.reset({
            index: 0,
            routes: [{ name: SCREENS.MAIN_TAB }],
        });
    }, [navigation]);

    const handleShare = async () => {
        try {
            const uri = await captureRef(viewRef, {
                format: 'jpg',
                quality: 1,
            });

            await Share.open({
                url: uri,
                type: 'image/jpeg',
            });
        } catch (err) {
            console.log(err);

        }
    };

    useEffect(() => {
        const findAcne = () => {
            if (!diagnosisResult.average || diagnosisResult.average.length === 0) {
                setFirstAcne(null);
                setSecondAcne(null);
                return;
            }
            const result = [...diagnosisResult.average].sort((a, b) => b.percent - a.percent);
            const sortedAcne = result.filter((item) => item.percent > 0.1);
            setSortedAverage(sortedAcne);
            setFirstAcne(sortedAcne[0]);
            setSecondAcne(sortedAcne.length > 1 ? sortedAcne[1] : null);
        };

        findAcne();
    }, [diagnosisResult.average]);



    const checkAcneExist = (acne: string) => {
        if (acneDataConfig && acneDataConfig.length > 0) {
            return acneDataConfig?.find((item: any) => item.acneName === acne);
        }
        return false;

    }

    const handleOpenModal = async (acne: string) => {
        try {
            // const jsonData = {
            //     acneName: 'muntrungca',
            //     data: {
            //         name: {
            //             vi: 'Mụn trứng cá',
            //             en: 'Mun trung ca'
            //         },
            //         reason: {
            //             vi: [
            //                 '[b]1. Tăng sản xuất dầu:[/b]',
            //                 'Sự tăng sản xuất dầu từ tuyến dầu là một trong những nguyên nhân chính gây mụn cám. Dầu thừa ngày có thể kết hợp với tế bào chết ở da và tao thành mụn cám[/t]',
            //                 '[b]2. Chế độ dinh dưỡng không cân đối:[/b]',
            //                 'Dinh dưỡng có ảnh hưởng lớn đến tình trạng da. Thiếu hụt vitamin A, E và khoáng chất như kẽm có thể góp phần vào sự hình thành mụn cám',
            //                 '[b]3. Sự thay đổi nội tiết tố[/b]',
            //                 'Sự kiến động trong hormone, đặc biệt là trong giai đoạn dậy thì và thai kỳ, có thể làm tăng sản xuất dầu dẫn đến mụn cám',
            //                 '[b]4. Không làm sạc da đúng cách[/b]',
            //                 'Sự không đều đặn trong việc làm sạch da có thể làm tăng cơ hội cho mụn cám hình thành. Da cần được làm sạch để loại bỏ dầu, bã nhờn và tế bào chết'
            //             ],
            //             en: [
            //                 '[b]1. Tăng sản xuất dầu[/b]',
            //                 'Sự tăng sản xuất dầu từ tuyến dầu là một trong những nguyên nhân chính gây mụn cám. Dầu thừa ngày có thể kết hợp với tế bào chết ở da và tao thành mụn cám[/t]',
            //                 '[b]2. Chế độ dinh dưỡng không cân đối[/b]',
            //                 'Dinh dưỡng có ảnh hưởng lớn đến tình trạng da. Thiếu hụt vitamin A, E và khoáng chất như kẽm có thể góp phần vào sự hình thành mụn cám',
            //                 '[b]3. Sự thay đổi nội tiết tố[/b]',
            //                 'Sự kiến động trong hormone, đặc biệt là trong giai đoạn dậy thì và thai kỳ, có thể làm tăng sản xuất dầu dẫn đến mụn cám',
            //                 '[b]4. Không làm sạc da đúng cách[/b]',
            //                 'Sự không đều đặn trong việc làm sạch da có thể làm tăng cơ hội cho mụn cám hình thành. Da cần được làm sạch để loại bỏ dầu, bã nhờn và tế bào chết'
            //             ]
            //         },
            //         resolve: {
            //             vi: [

            //             ],
            //             en: [
            //                 '[b]1. Chăm sóc da đúng cách[/b]',
            //                 '[t]- Sử dụng sửa rửa mặt phù hợp với da của bạn[/t]',
            //                 '[t]- Dùng kem chống năng hàng ngày để bảo vệ da khỏi tác động của tia UV[/t]',
            //                 '[b]2. Dinh dưỡng cân đối[/b]',
            //                 '[t]- Bổ sung chết độ ăn uống giàu vitamin và khoáng chất.[/t]',
            //                 '[t]- Uống đủ nước hàng ngày để duy trì độ ẩm cho da.[/t]',
            //                 '[b]3. Sự thay đổi nội tiết tố[/b]',
            //                 '[t]- Bổ sung chết độ ăn uống giàu vitamin và khoáng chất.[/t]',
            //                 '[t]- Uống đủ nước hàng ngày để duy trì độ ẩm cho da.[/t]',
            //                 '[b]4. Không làm sạc da đúng cách[/b]',
            //                 '[t]- Bổ sung chết độ ăn uống giàu vitamin và khoáng chất.[/t]',
            //                 '[t]- Uống đủ nước hàng ngày để duy trì độ ẩm cho da.[/t]',
            //             ]
            //         }
            //     }
            // }

            // const newData: AcneItemConfig | undefined = jsonData;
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

    useEffect(() => {
        const backAction = () => {
            backToMain();
            return true;
        };

        const subscription = BackHandler.addEventListener('hardwareBackPress', backAction);

        return () => {
            subscription.remove(); // Dọn dẹp listener khi component unmount
        };
    }, [backToMain]);

    const showDetailModal = async (detail: any, left: number, top: number, right: number, bottom: number) => {
        console.log(left, top, right, bottom, 'left, top, right, bottom');

        setSelectedAcneData(detail);

        const originalImageUri = image;

        const originalImageSize = await Image.getSize(originalImageUri);

        const scaleX = originalImageSize.width / viewWidth; // Kích thước gốc / Kích thước hiển thị
        const scaleY = originalImageSize.height / viewHeight; // Kích thước gốc / Kích thước hiển thị

        // Điều chỉnh tọa độ theo tỷ lệ
        const adjustedLeft = left * scaleX;
        const adjustedTop = top * scaleY;
        const adjustedWidth = (right - left) * scaleX;
        const adjustedHeight = (bottom - top) * scaleY;

        // Lưu URI của hình ảnh đã cắt
        const result = await RNPhotoManipulator.crop(originalImageUri, {
            x: adjustedLeft, // Tọa độ x đã điều chỉnh
            y: adjustedTop,   // Tọa độ y đã điều chỉnh
            width: adjustedWidth, // Chiều rộng đã điều chỉnh
            height: adjustedHeight, // Chiều cao đã điều chỉnh
        });

        setCroppedImage(result);
        setDetailModalVisible(true);
    }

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
                    <ViewShot ref={viewRef} style={styles.imageContainer}>
                        <Image source={{ uri: image }} resizeMode="cover" style={styles.image} />
                        {showDiagnosisArea === true && details.map((detail, index) => {
                            const top = viewHeight * detail.y1 / normalizedBoxHeight;
                            const bottom = viewHeight * detail.y2 / normalizedBoxHeight;
                            const left = viewWidth * detail.x1 / normalizedBoxWidth;
                            const right = viewWidth * detail.x2 / normalizedBoxWidth;
                            const baseLength = (right - left) < (bottom - top) ? (right - left) : (bottom - top);
                            return (
                                <TouchableOpacity onPress={async () => {
                                    showDetailModal(detail.data, left, top, right, bottom);
                                }} key={index} style={[styles.areaContainer, {
                                    left: left,
                                    top: top,
                                    width: right - left,
                                    height: bottom - top,
                                }]} >
                                    <View style={[styles.dotContainer, {
                                        width: baseLength,
                                        height: baseLength,
                                        borderRadius: baseLength / 2,
                                    }]} >
                                        <View style={[styles.dot, {
                                            width: baseLength * 0.4,
                                            height: baseLength * 0.4,
                                            borderRadius: baseLength / 2,
                                        }]} />
                                    </View>
                                </TouchableOpacity>
                            )
                        })}
                    </ViewShot>
                    <TouchableOpacity onPress={() => setIsImageZoomVisible(true)} style={styles.zoomButtonContainer}>
                        <Image source={AppImages.ic_zoom_image} resizeMode="contain" style={styles.zoomButton} />
                    </TouchableOpacity>
                </View>
                <View style={styles.contentContainer}>


                    {sortedAverage.length > 0 && <View style={styles.switchContainer}>
                        <Text style={styles.resultTitle}>{t('showDiagnosisArea')} </Text>
                        <CustomSwitch
                            value={showDiagnosisArea}
                            onValueChange={setShowDiagnosisArea}
                            trackColor={{ false: AppColors.stroke, true: AppColors.primary }}
                            thumbColor={AppColors.white}
                        />
                    </View>}

                    <View style={styles.resultContainer}>
                        <Text style={styles.resultTitle}>{t('result')}</Text>
                        <View style={styles.resultTextContainer}>
                            <AcneAreasIcon numberAreas={details.length} />
                            <Text style={styles.affectedText}>
                                {details.length} {t('acneAreas')}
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
                                {getAcneAreaName(firstAcne?.type, t) || ''} ({(firstAcne?.percent * 100).toFixed(1)}%)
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

                                    {getAcneAreaName(firstAcne?.type, t) || ''}
                                </Text>
                                {secondAcne && (
                                    <Text style={styles.conclusionText}>
                                        {t('and')}
                                    </Text>
                                )}
                                {secondAcne && (
                                    <Text style={styles.percentText}>
                                        {getAcneAreaName(secondAcne?.type, t) || ''}
                                    </Text>
                                )}
                            </Text>

                        </View>)}

                    {sortedAverage.length > 0 && (
                        <View style={styles.typeContainer}>
                            <Text style={styles.typeTitle}>{t('acneInfo')}</Text>
                            {sortedAverage.map((item: any, index: any) => (
                                <View key={index} style={styles.typeRow}>
                                    <View style={styles.typeTextContainer}>
                                        <Text style={styles.conclusionText}>{getAcneAreaName(item.type, t) || ''}</Text>
                                        {checkAcneExist(item.type) && <TouchableOpacity onPress={() => {
                                            handleOpenModal(item.type);
                                        }}
                                        >
                                            <Image source={AppImages.ic_info_circle} style={styles.infoIcon} resizeMode="contain" />
                                        </TouchableOpacity>}
                                    </View>
                                    <Text style={styles.percentText}>{(item.percent * 100).toFixed(1)}%</Text>
                                </View>

                            ))}
                        </View>
                    )}


                </View>
            </ScrollView>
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
            <DetailAreaModal
                visible={detailModalVisible}
                onClose={() => setDetailModalVisible(false)}
                acneData={selectedAcneData}
                croppedImage={croppedImage}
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
        padding: responsive.heightPixel(12),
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
        backgroundColor: '#F6F6F6',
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
    areaContainer: {
        position: 'absolute',
        borderStyle: 'solid',
        justifyContent: 'center',
        alignItems: 'center',
    },
    dot: {
        width: responsive.widthPixel(12),
        height: responsive.widthPixel(12),
        backgroundColor: AppColors.white,

    },
    dotContainer: {
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.3)',
    },
});

export default ResultDiagnosis;
