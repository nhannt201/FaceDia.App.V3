import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView as ScrollViewType,
  Keyboard,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { responsive } from '../utils/responsive';
import { Typography } from '../constants/typography';
import AppColors from '../constants/colors';
import { useTranslation } from 'react-i18next';
import LottieView from 'lottie-react-native';
import { callChatApi } from '../api/chatAPI';
import {
  AdEventType,
  InterstitialAd,
  RewardedAd,
  RewardedAdEventType,
  TestIds,
} from 'react-native-google-mobile-ads';
import AppConfig from '../constants/appConfig';
import {
  getRemoteConfig,
  getValue,
} from '@react-native-firebase/remote-config';
import { getApp } from '@react-native-firebase/app';
import useScreenTracking from '../hooks/useScreenTracking';
import logger from '../utils/logger';

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  suggestedQuestions?: string[];
}

const MAX_CHAT_COUNT = 30;
const CHAT_COUNT_KEY = 'CHAT_COUNT';
const MAX_INPUT_LENGTH = 256;

const adUnitId = __DEV__
  ? TestIds.REWARDED
  : 'ca-app-pub-9135456019257946/1129213446';

const rewardedAd = RewardedAd.createForAdRequest(adUnitId, {
  requestNonPersonalizedAdsOnly: true,
  keywords: AppConfig.adKeywords,
});

// Khởi tạo Interstitial Ad để hiển thị khi đóng reward sớm
const interstitialAdUnitId = __DEV__
  ? TestIds.INTERSTITIAL
  : 'ca-app-pub-9135456019257946/1810948144'; // Thay bằng ad unit id của bạn

const interstitialAd = InterstitialAd.createForAdRequest(interstitialAdUnitId, {
  requestNonPersonalizedAdsOnly: true,
  keywords: AppConfig.adKeywords,
});

const ChatBotScreen: React.FC = () => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // State để track keyboard visibility
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  // Tối ưu padding bottom cho input - động dựa trên keyboard
  const inputPaddingBottom = isKeyboardVisible
    ? Math.max(insets.bottom - 8, 5) // Minimal padding khi keyboard hiển thị
    : Platform.OS === 'android'
      ? Math.max(insets.bottom - 8, 10) // Thêm 15px phòng tab nav khi keyboard ẩn
      : Math.max(insets.bottom, 10) + 18; // Thêm 18px phòng tab nav cho iOS khi keyboard ẩn

  const [isSupportChat, setIsSupportChat] = useState<boolean>(false);
  const language = t('language');

  useScreenTracking();

  useEffect(() => {
    const remoteConfig = getRemoteConfig(getApp());
    const langData = getValue(remoteConfig, 'lang_support').asString();
    const parsedData = JSON.parse(langData);
    setIsSupportChat(parsedData.lang.includes(language));
  }, []);

  const initialMessage: ChatMessage = {
    id: Date.now().toString(),
    sender: 'bot',
    text: t('botIntro'),
    suggestedQuestions: [t('botSuggest1'), t('botSuggest2'), t('botSuggest3')],
  };

  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [currentMessage, setCurrentMessage] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [remainingChats, setRemainingChats] = useState<number>(MAX_CHAT_COUNT);
  const [lastQuery, setLastQuery] = useState<string>(''); // Lưu lại câu hỏi cuối cùng khi gọi API
  const scrollViewRef = useRef<ScrollViewType>(null);

  // Load dữ liệu khi mở app: lượt chat và lịch sử trò chuyện
  useEffect(() => {
    if (chatHistory.length === 0) setChatHistory([initialMessage]);

    const getRemainChat = async () => {
      try {
        const value = await AsyncStorage.getItem(CHAT_COUNT_KEY);
        if (value !== null) {
          setRemainingChats(value ? parseInt(value, 10) : MAX_CHAT_COUNT);
        } else {
          setRemainingChats(MAX_CHAT_COUNT);
        }
      } catch (error) {
        setRemainingChats(MAX_CHAT_COUNT);
      }
    };

    getRemainChat();
  }, []);

  // Cập nhật AsyncStorage khi số lượt chat thay đổi
  useEffect(() => {
    AsyncStorage.setItem(CHAT_COUNT_KEY, remainingChats.toString());
  }, [remainingChats]);

  useEffect(() => {
    const adLoadedListener = rewardedAd.addAdEventListener(
      RewardedAdEventType.LOADED,
      () => {
        logger.debug('RewardedAd loaded');
      },
    );

    const rewardedListener = rewardedAd.addAdEventListener(
      RewardedAdEventType.EARNED_REWARD,
      () => {
        setRemainingChats(MAX_CHAT_COUNT);
      },
    );

    // Load quảng cáo khi component được mount
    rewardedAd.load();

    return () => {
      // Xóa bỏ listener khi component unmount
      adLoadedListener();
      rewardedListener();
    };
  }, [setRemainingChats]);

  // Keyboard listeners để điều chỉnh padding động
  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      'keyboardDidShow',
      () => {
        setIsKeyboardVisible(true);
      },
    );
    const keyboardDidHideListener = Keyboard.addListener(
      'keyboardDidHide',
      () => {
        setIsKeyboardVisible(false);
      },
    );

    return () => {
      keyboardDidShowListener?.remove();
      keyboardDidHideListener?.remove();
    };
  }, []);

  // Cấu hình Interstitial Ad
  useEffect(() => {
    const unsubscribeInterstitialLoaded = interstitialAd.addAdEventListener(
      AdEventType.LOADED,
      () => {
        logger.debug('Interstitial Ad loaded');
      },
    );

    const unsubscribeInterstitialClosed = interstitialAd.addAdEventListener(
      AdEventType.CLOSED,
      () => {
        // Reset trạng thái và tải lại Interstitial Ad cho lần sử dụng sau
        setRemainingChats(MAX_CHAT_COUNT);
        interstitialAd.load();
      },
    );

    // Tải Interstitial Ad lần đầu
    interstitialAd.load();

    return () => {
      unsubscribeInterstitialLoaded();
      unsubscribeInterstitialClosed();
    };
  }, [setRemainingChats]);

  // Hàm hiển thị quảng cáo khi người dùng click
  const showRewardedAd = () => {
    try {
      rewardedAd.show();
    } catch (error) {
      logger.error('Lỗi khi hiển thị Rewarded Ad:', error);
      // Nếu có lỗi hiển thị Rewarded Ad, thử hiển thị Interstitial Ad
      try {
        interstitialAd.show();
      } catch {
        setRemainingChats(MAX_CHAT_COUNT);
      }
    }
  };

  // Trong hàm handleSend thay vì gọi API trực tiếp, ta gọi callChatApi
  const handleSend = async (
    questionText: string,
    skipAddingUserMessage = false,
  ): Promise<void> => {
    if (!questionText.trim()) return;
    if (remainingChats <= 0) return; // Nếu hết lượt chat

    setError('');
    setLastQuery(questionText);

    // Thêm tin nhắn của người dùng vào lịch sử chat nếu không được skip
    if (!skipAddingUserMessage) {
      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        sender: 'user',
        text: questionText,
      };
      setChatHistory(prev => [...prev, userMessage]);
    }

    setRemainingChats(prev => prev - 1);
    setLoading(true);
    setCurrentMessage('');

    try {
      const apiResponse = await callChatApi(language, questionText); // Gọi API từ file chatApi.ts

      // Tạo tin nhắn phản hồi từ bot dựa trên API response
      const botMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        text:
          apiResponse.response === 'unknown'
            ? t('botUnknown')
            : apiResponse.response,
        suggestedQuestions: apiResponse.suggested_questions || [],
      };
      setChatHistory(prev => [...prev, botMessage]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('botApiError') ?? 'Có lỗi xảy ra. Vui lòng thử lại.',
      );
    } finally {
      setLoading(false);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  };

  // Khi nhấn nút gửi từ input
  const onSendPress = (): void => {
    if (loading) return;
    if (currentMessage.trim().length > 0) {
      handleSend(currentMessage.trim());
      // Cuộn xuống sau khi gửi tin nhắn
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 50);
    }
  };

  // Khi nhấn vào câu hỏi gợi ý
  const onSuggestedQuestionPress = (question: string): void => {
    if (loading) return;

    // Thêm tin nhắn của người dùng vào lịch sử chat
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: question,
    };
    setChatHistory(prev => [...prev, userMessage]);

    // Cuộn xuống ngay lập tức sau khi thêm câu hỏi
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 50);

    // Gọi API để lấy câu trả lời, với cờ skipAddingUserMessage=true để tránh tạo tin nhắn trùng lặp
    handleSend(question, true);
  };

  // Xử lý retry: Gọi lại API với câu hỏi cuối cùng (lastQuery)
  const handleRetry = async (): Promise<void> => {
    if (!lastQuery) return;
    setError('');
    setLoading(true);
    try {
      const apiResponse = await callChatApi(language, lastQuery);
      const botMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        text:
          apiResponse.response === 'unknown'
            ? t('botUnknown')
            : apiResponse.response,
        suggestedQuestions: apiResponse.suggested_questions || [],
      };
      setChatHistory(prev => [...prev, botMessage]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('botApiError') ?? 'Có lỗi xảy ra. Vui lòng thử lại.',
      );
    } finally {
      setLoading(false);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  };

  // Nhận thêm lượt chat (reset về 20) – sau này có thể tích hợp quảng cáo
  const onResetChatCount = (): void => {
    showRewardedAd();
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'top']}>
      {/* Header cố định */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t('chatbot')}</Text>
        {isSupportChat && (
          <View style={styles.headerActions}>
            <View style={styles.headerButton}>
              <Text style={styles.headerButtonText}>
                {t('remaining')}: {remainingChats}
              </Text>
            </View>
          </View>
        )}
      </View>

      {!isSupportChat && (
        <View style={styles.containerNoSupport}>
          <View style={styles.contentNoSupport}>
            <LottieView
              source={require('../assets/animations/notfound.json')}
              autoPlay
              loop
              style={styles.lottie}
            />
            <Text style={styles.noSupportText}>{t('languageNotSupport')}</Text>
          </View>
        </View>
      )}

      {/* KeyboardAvoidingView wraps ScrollView and input area */}
      {isSupportChat && (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardAvoidContainer}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
        >
          {/* Khu vực hiển thị lịch sử chat */}
          <ScrollView
            style={styles.chatContainer}
            ref={scrollViewRef}
            contentContainerStyle={styles.chatContent}
          >
            {chatHistory.map(message => (
              <View
                key={message.id}
                style={[
                  styles.messageBubble,
                  message.sender === 'user'
                    ? styles.userBubble
                    : styles.botBubble,
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    message.sender === 'user' && styles.userMessageText,
                  ]}
                  selectable={true}
                >
                  {message.text}
                </Text>
                {message.sender === 'bot' &&
                  message.suggestedQuestions &&
                  message.suggestedQuestions.length > 0 && (
                    <View style={styles.suggestedContainer}>
                      {message.suggestedQuestions.map((question, index) => (
                        <TouchableOpacity
                          key={index}
                          style={styles.suggestedButton}
                          onPress={() => onSuggestedQuestionPress(question)}
                        >
                          <Text style={styles.suggestedText} selectable={true}>
                            {question}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
              </View>
            ))}

            {loading && (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={AppColors.primary} />
                <Text style={styles.loadingText}>{t('answering')}</Text>
              </View>
            )}

            {error ? (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText} selectable={true}>
                  {error}
                </Text>
                <TouchableOpacity
                  style={styles.retryButton}
                  onPress={handleRetry}
                >
                  <Text style={styles.retryText}>{t('tryAgain')}</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Nếu lượt chat về 0, hiển thị nút ở cuối danh sách chat */}
            {remainingChats === 0 && (
              <TouchableOpacity
                style={styles.outOfChatsContainer}
                onPress={onResetChatCount}
              >
                <Text style={styles.outOfChatsText}>
                  {t('clickToReceiveMoreChat')}
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>
          {/* Khu vực nhập tin nhắn */}
          {remainingChats > 0 && (
            <View
              style={[
                styles.inputContainer,
                { paddingBottom: inputPaddingBottom },
              ]}
            >
              <TextInput
                style={styles.textInput}
                placeholder={t('enterQuestion')}
                value={currentMessage}
                placeholderTextColor="#999"
                onChangeText={setCurrentMessage}
                maxLength={MAX_INPUT_LENGTH}
                editable={!loading && remainingChats > 0}
                returnKeyType="send"
                onSubmitEditing={onSendPress}
              />
              <TouchableOpacity
                style={styles.sendButton}
                onPress={onSendPress}
                disabled={loading || remainingChats <= 0}
              >
                <Text style={styles.sendButtonText}>{t('send')}</Text>
              </TouchableOpacity>
            </View>
          )}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.white,
  },
  header: {
    backgroundColor: AppColors.white,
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    marginLeft: responsive.spacing(10),
    paddingVertical: responsive.spacing(6),
    paddingHorizontal: responsive.spacing(8),
    backgroundColor: AppColors.primary,
    borderRadius: 5,
  },
  headerButtonText: {
    ...Typography.bodySmallMedium,
    color: AppColors.white,
  },
  chatContainer: {
    flex: 1,
    paddingHorizontal: responsive.spacing(10),
    backgroundColor: AppColors.light,
  },
  chatContent: {
    paddingVertical: responsive.spacing(10),
  },
  messageBubble: {
    marginBottom: responsive.spacing(10),
    padding: responsive.spacing(10),
    borderRadius: 10,
    maxWidth: '80%',
  },
  userBubble: {
    backgroundColor: AppColors.primary,
    alignSelf: 'flex-end',
  },
  botBubble: {
    backgroundColor: AppColors.white,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: AppColors.stroke,
  },
  messageText: {
    ...Typography.bodyLargeRegular,
    color: AppColors.strong,
  },
  userMessageText: {
    color: AppColors.white,
  },
  suggestedContainer: {
    marginTop: responsive.spacing(8),
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  suggestedButton: {
    backgroundColor: AppColors.white,
    padding: responsive.spacing(6),
    borderRadius: 5,
    marginRight: responsive.spacing(6),
    marginTop: responsive.spacing(6),
    borderWidth: 1,
    borderColor: AppColors.primary,
  },
  suggestedText: {
    ...Typography.bodySmallRegular,
    color: AppColors.strong,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: responsive.spacing(10),
  },
  loadingText: {
    marginLeft: responsive.spacing(6),
    ...Typography.bodySmallMedium,
    color: AppColors.primary,
  },
  errorContainer: {
    alignItems: 'center',
    marginVertical: responsive.spacing(10),
  },
  errorText: {
    ...Typography.bodySmallMedium,
    color: AppColors.danger,
  },
  retryButton: {
    marginTop: responsive.spacing(6),
    backgroundColor: AppColors.primary,
    padding: responsive.spacing(8),
    borderRadius: 5,
  },
  retryText: {
    ...Typography.bodySmallMedium,
    color: AppColors.white,
  },
  outOfChatsContainer: {
    backgroundColor: AppColors.danger,
    padding: responsive.spacing(10),
    alignItems: 'center',
    marginVertical: responsive.spacing(10),
    borderRadius: 5,
  },
  outOfChatsText: {
    ...Typography.bodySmallMedium,
    color: AppColors.white,
  },
  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: responsive.spacing(10),
    paddingTop: responsive.spacing(10),
    // paddingBottom sẽ được set động dựa trên platform
    borderTopWidth: 1,
    borderColor: AppColors.stroke,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    position: 'relative',
    zIndex: 10, // Tăng zIndex để đảm bảo input nằm trên tab navigation
    elevation: 10, // Thêm elevation cho Android
  },
  textInput: {
    flex: 1,
    padding: responsive.spacing(10),
    borderWidth: 1,
    borderColor: AppColors.stroke,
    borderRadius: 5,
    marginRight: responsive.spacing(10),
    ...Typography.bodySmallRegular,
    color: AppColors.strong,
  },
  sendButton: {
    backgroundColor: AppColors.primary,
    padding: responsive.spacing(10),
    borderRadius: 5,
  },
  sendButtonText: {
    ...Typography.bodySmallMedium,
    color: AppColors.white,
  },
  containerNoSupport: {
    justifyContent: 'center',
    alignItems: 'center',
    flex: 1,
    height: '100%',
    backgroundColor: AppColors.light,
  },
  noSupportText: {
    ...Typography.bodyLargeRead,
    textAlign: 'center',
  },
  contentNoSupport: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: responsive.widthPixel(24),
    alignItems: 'center',
    width: '80%',
  },
  lottie: {
    width: responsive.widthPixel(120),
    height: responsive.widthPixel(120),
  },
  keyboardAvoidContainer: {
    flex: 1,
  },
});

export default ChatBotScreen;
