import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeft, Send } from 'lucide-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { RootState, AppDispatch } from '@/store/store';
import {
  addMessage,
  updateLastMessage,
  setGenerating,
  setModelLoaded,
  setModelAvailable,
  setError,
  ChatMessage,
} from '@/store/slices/chatSlice';
import {
  initChat,
  isChatReady,
  getAcneInfo,
  sendMessage,
  isModelAvailable as checkModelAvailable,
  copyModelFromDownloads,
  downloadModel,
  isRelevantQuery,
} from '@/services/chatService';
import i18n from '@/i18n';

const ChatScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const colors = useThemeColors();

  const {
    messages,
    isGenerating,
    isModelLoaded,
    isModelAvailable: modelAvail,
  } = useSelector((s: RootState) => s.chat);
  const chatModel = useSelector((s: RootState) => s.settings.chatModel);

  const acneTypes = (route.params as any)?.acneTypes as string[] | undefined;
  const [inputText, setInputText] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  // Track keyboard visibility
  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener('keyboardDidHide', () =>
      setKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Check model availability and auto-load
  useEffect(() => {
    const check = async () => {
      let available = await checkModelAvailable(chatModel);
      if (!available) {
        available = await copyModelFromDownloads(chatModel);
      }
      dispatch(setModelAvailable(available));
      if (available && !isChatReady()) {
        const loaded = await initChat(chatModel);
        dispatch(setModelLoaded(loaded));
      }
    };
    check();
  }, [dispatch, chatModel]);

  const handleDownloadModel = useCallback(async () => {
    setIsDownloading(true);
    setDownloadProgress(0);
    const success = await downloadModel(chatModel, progress => {
      setDownloadProgress(progress);
    });
    setIsDownloading(false);
    if (success) {
      dispatch(setModelAvailable(true));
      const loaded = await initChat(chatModel);
      dispatch(setModelLoaded(loaded));
    }
  }, [dispatch, chatModel]);

  // Auto-generate acne info on first load if acneTypes provided
  useEffect(() => {
    if (
      acneTypes &&
      acneTypes.length > 0 &&
      isModelLoaded &&
      messages.length === 0
    ) {
      generateAcneInfo(acneTypes);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModelLoaded, acneTypes]);

  const generateAcneInfo = useCallback(
    async (types: string[]) => {
      const userMsg: ChatMessage = {
        id: `msg_${Date.now()}_user`,
        role: 'user',
        content: t('chat.askingAbout', {
          types: types.map(tt => t(`acneTypes.${tt}`)).join(', '),
        }),
        timestamp: Date.now(),
      };
      dispatch(addMessage(userMsg));

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_assistant`,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
      };
      dispatch(addMessage(assistantMsg));
      dispatch(setGenerating(true));

      try {
        let accumulated = '';
        await getAcneInfo(types, i18n.language, (token: string) => {
          accumulated += token;
          dispatch(updateLastMessage(accumulated));
        });
        dispatch(setGenerating(false));
      } catch (err) {
        dispatch(setError(String(err)));
        dispatch(setGenerating(false));
      }
    },
    [dispatch, t],
  );

  const handleSend = useCallback(async () => {
    const text = inputText.trim();
    if (!text || isGenerating) return;
    setInputText('');

    // Treat any user message as a request about acne types from the input
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_user`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };
    dispatch(addMessage(userMsg));

    if (!isModelLoaded) {
      const errMsg: ChatMessage = {
        id: `msg_${Date.now()}_err`,
        role: 'assistant',
        content: t('chat.modelNotAvailable'),
        timestamp: Date.now(),
      };
      dispatch(addMessage(errMsg));
      return;
    }

    // Relevance check — silently decline off-topic queries
    if (!isRelevantQuery(text, messages.length > 0)) {
      const declineMsg: ChatMessage = {
        id: `msg_${Date.now()}_decline`,
        role: 'assistant',
        content: t('chat.offTopicResponse'),
        timestamp: Date.now(),
      };
      dispatch(addMessage(declineMsg));
      return;
    }

    const assistantMsg: ChatMessage = {
      id: `msg_${Date.now()}_assistant`,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
    };
    dispatch(addMessage(assistantMsg));
    dispatch(setGenerating(true));

    try {
      // Build history from stored messages for context
      const history = [...messages, userMsg]
        .filter(m => m.role !== 'system')
        .map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }));

      let accumulated = '';
      await sendMessage(history, i18n.language, (token: string) => {
        accumulated += token;
        dispatch(updateLastMessage(accumulated));
      });
      dispatch(setGenerating(false));
    } catch (err) {
      dispatch(setError(String(err)));
      dispatch(setGenerating(false));
    }
  }, [inputText, isGenerating, isModelLoaded, messages, dispatch, t]);

  const handleGoBack = () => navigation.goBack();

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';
    return (
      <View
        style={[
          styles.messageBubble,
          isUser
            ? [styles.messageBubbleUser, { backgroundColor: colors.primary }]
            : [
              styles.messageBubbleAssistant,
              { backgroundColor: colors.surface },
            ],
        ]}>
        <Text
          style={[
            styles.messageText,
            { color: isUser ? colors.white : colors.textPrimary },
          ]}>
          {item.content || (isGenerating ? '...' : '')}
        </Text>
      </View>
    );
  };

  // Reduce bottom padding when keyboard is visible to avoid extra whitespace
  const bottomPadding = keyboardVisible
    ? Spacing.xs
    : insets.bottom + Spacing.sm;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={insets.top}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <TouchableOpacity
          onPress={handleGoBack}
          style={[styles.backButton, { backgroundColor: colors.surface }]}>
          <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
          {t('chat.title')}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* AI Disclaimer */}
      <View
        style={[styles.aiDisclaimer, { backgroundColor: colors.disclaimerBg }]}>
        <Text style={[styles.aiDisclaimerText, { color: colors.disclaimerText }]}>
          {t('chat.aiDisclaimer')}
        </Text>
      </View>

      {/* Model status banner */}
      {!modelAvail && !isDownloading && (
        <View style={[styles.banner, { backgroundColor: colors.disclaimerBg }]}>
          <View style={styles.bannerContent}>
            <Text style={[styles.bannerText, { color: colors.disclaimerText }]}>
              {t('chat.modelNotAvailable')}
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleDownloadModel}
            style={[styles.downloadBtn, { backgroundColor: colors.primary }]}>
            <Text style={[styles.downloadBtnText, { color: colors.white }]}>
              {t('chat.downloadModel')}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {isDownloading && (
        <View style={[styles.banner, { backgroundColor: colors.primaryLight }]}>
          <ActivityIndicator size="small" color={colors.primary} />
          <View style={styles.downloadContent}>
            <Text style={[styles.bannerText, { color: colors.textSecondary }]}>
              {t('chat.downloading', {
                percent: Math.round(downloadProgress * 100),
              })}
            </Text>
            <View
              style={[styles.progressBar, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${downloadProgress * 100}%`,
                    backgroundColor: colors.primary,
                  },
                ]}
              />
            </View>
          </View>
        </View>
      )}

      {modelAvail && !isModelLoaded && (
        <View style={[styles.banner, { backgroundColor: colors.primaryLight }]}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text
            style={[
              styles.bannerText,
              { color: colors.textSecondary, marginLeft: Spacing.sm },
            ]}>
            {t('chat.loadingModel')}
          </Text>
        </View>
      )}

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.messageList}
        onContentSizeChange={() =>
          flatListRef.current?.scrollToEnd({ animated: true })
        }
      />

      {/* Input */}
      <View
        style={[
          styles.inputContainer,
          {
            paddingBottom: bottomPadding,
            backgroundColor: colors.surface,
            borderTopColor: colors.divider,
          },
        ]}>
        <TextInput
          style={[
            styles.textInput,
            {
              backgroundColor: colors.background,
              color: colors.textPrimary,
              borderColor: colors.border,
            },
          ]}
          placeholder={t('chat.placeholder')}
          placeholderTextColor={colors.textHint}
          value={inputText}
          onChangeText={setInputText}
          editable={!isGenerating}
          multiline
          maxLength={500}
        />
        <TouchableOpacity
          onPress={handleSend}
          disabled={isGenerating || !inputText.trim()}
          style={[
            styles.sendButton,
            {
              backgroundColor:
                isGenerating || !inputText.trim()
                  ? colors.border
                  : colors.primary,
            },
          ]}>
          <Send size={18} color="#FFFFFF" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.sm,
  },
  headerTitle: { ...Typography.subtitle },
  headerSpacer: { width: 40 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  bannerText: { ...Typography.caption },
  aiDisclaimer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
    alignItems: 'center',
  },
  aiDisclaimerText: {
    ...Typography.small,
    textAlign: 'center',
  },
  messageList: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  messageBubble: {
    maxWidth: '80%',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    ...Shadow.sm,
  },
  messageBubbleUser: {
    alignSelf: 'flex-end',
  },
  messageBubbleAssistant: {
    alignSelf: 'flex-start',
  },
  messageText: { ...Typography.body, lineHeight: 22 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  textInput: {
    flex: 1,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    maxHeight: 100,
    ...Typography.body,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.sm,
  },
  downloadBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginLeft: Spacing.sm,
  },
  downloadBtnText: {
    ...Typography.captionMedium,
    fontWeight: '600',
  },
  bannerContent: {
    flex: 1,
  },
  downloadContent: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    marginTop: Spacing.xs,
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    borderRadius: 2,
  },
});

export default ChatScreen;
