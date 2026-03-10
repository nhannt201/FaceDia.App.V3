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
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeft, Send, RotateCcw, Square } from 'lucide-react-native';
import LottieView from 'lottie-react-native';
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
  setDownloading,
  setDownloadProgress,
  clearChat,
  ChatMessage,
} from '@/store/slices/chatSlice';
import {
  detectPreferredLanguage,
  initChat,
  getAcneInfo,
  sendMessage,
  isModelAvailable as checkModelAvailable,
  downloadModel,
  isRelevantQuery,
  generateSuggestions,
  getLoadedModelSize,
  stopGeneration,
} from '@/services/chatService';
import { setKeepScreenOn } from '@/utils/keepScreenOn';

// Animated typing dots shown while bot generates a response
const TypingDots: React.FC<{ color: string }> = ({ color }) => {
  const dots = [
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
  ];
  useEffect(() => {
    dots.forEach((dot, i) => {
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(dot, {
            toValue: 1,
            duration: 280,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0,
            duration: 280,
            useNativeDriver: true,
          }),
          Animated.delay(450 - i * 150),
        ]),
      ).start();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingVertical: 2,
      }}>
      {dots.map((dot, i) => (
        <Animated.View
          key={i}
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: color,
            opacity: dot,
            transform: [
              {
                translateY: dot.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -4],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
};

const ChatScreen: React.FC = () => {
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
    isDownloading,
    downloadProgress,
  } = useSelector((s: RootState) => s.chat);
  const chatModel = useSelector((s: RootState) => s.settings.chatModel);
  const language = useSelector((s: RootState) => s.settings.language);
  const responseQuality = useSelector(
    (s: RootState) => s.settings.responseQuality,
  );
  const verifyAiResponse = useSelector(
    (s: RootState) => s.settings.verifyAiResponse,
  );

  const acneTypes = (route.params as any)?.acneTypes as string[] | undefined;
  const [inputText, setInputText] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const flatListRef = useRef<FlatList>(null);

  const quickSuggestions: string[] = t('chat.quickSuggestions', {
    returnObjects: true,
  }) as any;

  useEffect(() => {
    setKeepScreenOn(true);
    return () => {
      setKeepScreenOn(false);
    };
  }, []);

  // Auto-scroll on every message update (including streaming tokens)
  useEffect(() => {
    if (messages.length > 0) {
      // Small delay to let FlatList finish layout before scrolling
      const timer = setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: false });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [messages]);

  // Check model availability and auto-load
  useEffect(() => {
    const check = async () => {
      // If a different model is currently loaded, mark as not loaded
      const loadedSize = getLoadedModelSize();
      if (loadedSize && loadedSize !== chatModel) {
        dispatch(setModelLoaded(false));
      }

      // Check if model file already exists in documents
      const available = await checkModelAvailable(chatModel);

      dispatch(setModelAvailable(available));
      if (available) {
        dispatch(setModelLoaded(false));
        const loaded = await initChat(chatModel);
        dispatch(setModelLoaded(loaded));
      } else {
        dispatch(setModelLoaded(false));
      }
    };
    check();
  }, [dispatch, chatModel]);

  const handleDownloadModel = useCallback(async () => {
    dispatch(setDownloading(true));
    dispatch(setDownloadProgress(0));

    const ok = await downloadModel(chatModel, progress => {
      dispatch(setDownloadProgress(progress));
    });
    dispatch(setDownloading(false));
    if (ok) {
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
      const targetLanguage = language;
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
        const ready = await initChat(chatModel);
        if (!ready) {
          dispatch(updateLastMessage(t('chat.generationFailed')));
          dispatch(setGenerating(false));
          return;
        }

        const translatedTypes = types.map(tt => t(`acneTypes.${tt}`));
        const responseText = await getAcneInfo(
          translatedTypes,
          targetLanguage,
          (cleaned: string) => {
            dispatch(updateLastMessage(cleaned));
          },
          {
            responseQuality,
            targetLanguage,
            verifyRelevance: verifyAiResponse,
          },
        );
        dispatch(setGenerating(false));
        const chips = await generateSuggestions(responseText, targetLanguage);
        setSuggestions(chips);
      } catch (err) {
        dispatch(updateLastMessage(t('chat.generationFailed')));
        dispatch(setError(String(err)));
        dispatch(setGenerating(false));
      }
    },
    [dispatch, t, language, chatModel, responseQuality, verifyAiResponse],
  );

  const handleSend = useCallback(
    async (overrideText?: string) => {
      const text = (overrideText ?? inputText).trim();
      if (!text || isGenerating) return;
      const targetLanguage = detectPreferredLanguage(text, language);
      setInputText('');
      setSuggestions([]);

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
        const ready = await initChat(chatModel);
        if (!ready) {
          dispatch(updateLastMessage(t('chat.generationFailed')));
          dispatch(setGenerating(false));
          return;
        }

        // Build history from stored messages for context
        const history = [...messages, userMsg]
          .filter(m => m.role !== 'system')
          .map(m => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          }));

        const responseText = await sendMessage(
          history,
          targetLanguage,
          (cleaned: string) => {
            dispatch(updateLastMessage(cleaned));
          },
          {
            responseQuality,
            targetLanguage,
            verifyRelevance: verifyAiResponse,
          },
        );
        dispatch(setGenerating(false));
        const chips = await generateSuggestions(responseText, targetLanguage);
        setSuggestions(chips);
      } catch (err) {
        dispatch(updateLastMessage(t('chat.generationFailed')));
        dispatch(setError(String(err)));
        dispatch(setGenerating(false));
      }
    },
    [
      inputText,
      isGenerating,
      isModelLoaded,
      messages,
      dispatch,
      t,
      language,
      chatModel,
      responseQuality,
      verifyAiResponse,
    ],
  );

  const handleGoBack = () => navigation.goBack();

  const handleNewChat = useCallback(() => {
    dispatch(clearChat());
    setSuggestions([]);
  }, [dispatch]);

  const handleStopGeneration = useCallback(() => {
    stopGeneration();
    dispatch(setGenerating(false));
  }, [dispatch]);

  const handleSendSuggestion = useCallback(
    (suggestion: string) => {
      handleSend(suggestion);
    },
    [handleSend],
  );

  // Inline **bold** and *italic* rendering
  const renderInline = useCallback((text: string, textColor: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((part, j) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <Text key={j} style={{ fontWeight: '700', color: textColor }}>
            {part.slice(2, -2)}
          </Text>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return (
          <Text key={j} style={{ fontStyle: 'italic', color: textColor }}>
            {part.slice(1, -1)}
          </Text>
        );
      }
      return part;
    });
  }, []);

  // Markdown-like rendering for assistant messages
  const renderFormattedText = useCallback(
    (text: string, textColor: string) => {
      // Clean up excessive blank lines
      const cleaned = text.replace(/\n{3,}/g, '\n\n');
      const lines = cleaned.split('\n');
      return lines.map((line, i) => {
        const trimmed = line.trimStart();
        // Skip empty lines but keep spacing
        if (trimmed === '') {
          return <Text key={i}>{'\n'}</Text>;
        }
        // Headings (#, ##, ###)
        if (/^#{1,3}\s/.test(trimmed)) {
          const heading = trimmed.replace(/^#+\s/, '');
          return (
            <Text
              key={i}
              style={[
                styles.messageText,
                { color: textColor, fontWeight: '700', fontSize: 15 },
              ]}>
              {renderInline(heading, textColor)}
              {'\n'}
            </Text>
          );
        }
        // Bullet points (-, •, *)
        if (/^[-•*]\s/.test(trimmed)) {
          const content = trimmed.replace(/^[-•*]\s/, '');
          return (
            <Text key={i} style={[styles.messageText, { color: textColor }]}>
              {'  \u2022 '}
              {renderInline(content, textColor)}
              {'\n'}
            </Text>
          );
        }
        // Numbered list
        if (/^\d+[.)\s]/.test(trimmed)) {
          return (
            <Text key={i} style={[styles.messageText, { color: textColor }]}>
              {'  '}
              {renderInline(trimmed, textColor)}
              {'\n'}
            </Text>
          );
        }
        return (
          <Text key={i} style={[styles.messageText, { color: textColor }]}>
            {renderInline(line, textColor)}
            {i < lines.length - 1 ? '\n' : ''}
          </Text>
        );
      });
    },
    [renderInline],
  );

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';
    const textColor = isUser ? colors.white : colors.textPrimary;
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
        {item.content ? (
          isUser ? (
            <Text style={[styles.messageText, { color: textColor }]}>
              {item.content}
            </Text>
          ) : (
            <View>{renderFormattedText(item.content, textColor)}</View>
          )
        ) : (
          <TypingDots color={colors.textHint} />
        )}
      </View>
    );
  };

  const wrapperProps =
    Platform.OS === 'ios'
      ? { behavior: 'padding' as const, keyboardVerticalOffset: insets.top }
      : { behavior: 'height' as const };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      {...wrapperProps}>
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
        <TouchableOpacity
          onPress={handleNewChat}
          style={[styles.backButton, { backgroundColor: colors.surface }]}>
          <RotateCcw size={18} color={colors.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
      </View>

      {/* AI Disclaimer */}
      <View
        style={[styles.aiDisclaimer, { backgroundColor: colors.disclaimerBg }]}>
        <Text
          style={[styles.aiDisclaimerText, { color: colors.disclaimerText }]}>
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
      {messages.length === 0 ? (
        <View style={styles.emptyState}>
          <LottieView
            source={require('@/assets/animations/logo.json')}
            autoPlay
            loop
            style={styles.emptyLogo}
          />
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            {t('chat.welcomeTitle')}
          </Text>
          <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
            {t('chat.welcomeSubtitle')}
          </Text>
          <View style={styles.quickSuggestions}>
            {quickSuggestions.map((q, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  styles.quickChip,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => handleSend(q)}
                disabled={!isModelLoaded || isGenerating}>
                <Text
                  style={[
                    styles.quickChipText,
                    {
                      color: isModelLoaded
                        ? colors.textPrimary
                        : colors.textHint,
                    },
                  ]}>
                  {q}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.messageList}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: false })
          }
          ListFooterComponent={
            suggestions.length > 0 && !isGenerating ? (
              <View style={styles.suggestionsWrap}>
                {suggestions.map((s, i) => (
                  <TouchableOpacity
                    key={i}
                    style={[
                      styles.suggestionChip,
                      {
                        backgroundColor: colors.primaryLight,
                        borderColor: colors.primary,
                      },
                    ]}
                    onPress={() => handleSendSuggestion(s)}>
                    <Text
                      style={[
                        styles.suggestionChipText,
                        { color: colors.primary },
                      ]}>
                      {s}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null
          }
        />
      )}

      {/* Input */}
      <View
        style={[
          styles.inputContainer,
          {
            paddingBottom: insets.bottom || Spacing.sm,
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
          placeholder={
            isModelLoaded ? t('chat.placeholder') : t('chat.modelNotReady')
          }
          placeholderTextColor={colors.textHint}
          value={inputText}
          onChangeText={setInputText}
          editable={!isGenerating && isModelLoaded}
          multiline
          maxLength={500}
        />
        {isGenerating ? (
          <TouchableOpacity
            onPress={handleStopGeneration}
            style={[
              styles.sendButton,
              { backgroundColor: colors.error || '#E53935' },
            ]}>
            <Square
              size={16}
              color="#FFFFFF"
              strokeWidth={2.5}
              fill="#FFFFFF"
            />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => handleSend()}
            disabled={!inputText.trim() || !isModelLoaded}
            style={[
              styles.sendButton,
              {
                backgroundColor:
                  !inputText.trim() || !isModelLoaded
                    ? colors.border
                    : colors.primary,
              },
            ]}>
            <Send size={18} color="#FFFFFF" strokeWidth={2.5} />
          </TouchableOpacity>
        )}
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
  suggestionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  suggestionChip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
  },
  suggestionChipText: {
    ...Typography.body,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  emptyLogo: {
    width: 100,
    height: 100,
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    ...Typography.h3,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  emptySubtitle: {
    ...Typography.body,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  quickSuggestions: {
    width: '100%',
    gap: Spacing.sm,
  },
  quickChip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
  },
  quickChipText: {
    ...Typography.body,
    textAlign: 'center',
  },
});

export default ChatScreen;
