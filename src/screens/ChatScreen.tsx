import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  FlatList,
  TouchableOpacity,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Animated,
  LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeft, Send, RotateCcw, Square } from 'lucide-react-native';
import LottieView from 'lottie-react-native';
import { useThemeColors } from '@/theme/ThemeProvider';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius, Shadow } from '@/theme/spacing';
import { ThinkingPanel } from '@/components';
import { RootState, AppDispatch } from '@/store/store';
import {
  addMessage,
  setSuggestions,
  updateLastMessage,
  updateLastMessageThinking,
  setGenerating,
  setError,
  clearChat,
  setActiveSessionId,
  markLastMessageCancelled,
  removeLastMessage,
  ChatMessage,
} from '@/store/slices/chatSlice';
import { chatStorage } from '@/services/storage';
import {
  initChat,
  getAcneInfo,
  sendMessage,
  generateSuggestions,
  generateDynamicQuestions,
  getLoadedModelSize,
  stopGeneration,
  llmQueue,
} from '@/services/chatService';
import {
  getCachedDynamicQuestions,
  setCachedDynamicQuestions,
} from '@/services/prefetchCache';
import { setKeepScreenOn } from '@/utils/keepScreenOn';
import { cleanResponse, stripMarkdown } from '@/utils/textClean';
import { useTypewriter } from '@/utils/useTypewriter';
import type { RootStackParamList } from '@/types';
import type { ColorPalette } from '@/theme/colors';

// Animated typing dots shown while bot generates a response
const TypingDots: React.FC<{ color: string }> = ({ color }) => {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;
  const dots = [dot1, dot2, dot3];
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

interface EmptyChatStateProps {
  colors: ColorPalette;
  dynamicQuestions: string[];
  isGenerating: boolean;
  isModelLoaded: boolean;
  onSend: (text: string) => void;
  quickSuggestions: string[];
  t: (key: string) => string;
}

const EmptyChatState: React.FC<EmptyChatStateProps> = ({
  colors,
  dynamicQuestions,
  isGenerating,
  isModelLoaded,
  onSend,
  quickSuggestions,
  t,
}) => {
  const welcomeTitleStr = t('chat.welcomeTitle');
  const welcomeSubtitleStr = t('chat.welcomeSubtitle');
  const titleTypeDuration = welcomeTitleStr.length * 25 + 200;
  const typedWelcomeTitle = useTypewriter(welcomeTitleStr, 25, 200);
  const typedWelcomeSubtitle = useTypewriter(
    welcomeSubtitleStr,
    18,
    titleTypeDuration + 120,
  );
  const [chipAnims, setChipAnims] = useState<Animated.Value[]>([]);

  useEffect(() => {
    if (dynamicQuestions.length === 0) {
      setChipAnims([]);
      return;
    }

    const newAnims = quickSuggestions.map(() => new Animated.Value(0));
    setChipAnims(newAnims);
    const timer = setTimeout(() => {
      Animated.stagger(
        80,
        newAnims.map(value =>
          Animated.timing(value, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
        ),
      ).start();
    }, 30);

    return () => clearTimeout(timer);
  }, [dynamicQuestions.length, quickSuggestions]);

  return (
    <ScrollView
      style={styles.emptyStateScroll}
      contentContainerStyle={styles.emptyStateContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      <LottieView
        source={require('@/assets/animations/logo.json')}
        autoPlay
        loop
        style={styles.emptyLogo}
      />
      <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
        {typedWelcomeTitle || ' '}
      </Text>
      <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
        {typedWelcomeSubtitle || ' '}
      </Text>
      <View style={styles.quickSuggestions}>
        {quickSuggestions.map((question, index) => (
          <Animated.View
            key={index}
            style={
              chipAnims[index]
                ? {
                    opacity: chipAnims[index],
                    transform: [
                      {
                        translateY: chipAnims[index].interpolate({
                          inputRange: [0, 1],
                          outputRange: [8, 0],
                        }),
                      },
                    ],
                  }
                : undefined
            }>
            <TouchableOpacity
              style={[
                styles.quickChip,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => onSend(question)}
              disabled={!isModelLoaded || isGenerating}>
              <Text
                style={[
                  styles.quickChipText,
                  {
                    color: isModelLoaded ? colors.textPrimary : colors.textHint,
                  },
                ]}>
                {question}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        ))}
      </View>
    </ScrollView>
  );
};

const ChatScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const colors = useThemeColors();

  const { messages, suggestions, isGenerating, isModelLoaded } = useSelector(
    (s: RootState) => s.chat,
  );
  const chatModel = useSelector((s: RootState) => s.settings.chatModel);
  const language = useSelector((s: RootState) => s.settings.language);
  const responseQuality = useSelector(
    (s: RootState) => s.settings.responseQuality,
  );
  const reasoningEnabled = useSelector(
    (s: RootState) => s.settings.reasoningEnabled,
  );

  const acneTypes = (route.params as RootStackParamList['Chat'] | undefined)
    ?.acneTypes;
  const acneScanData = (route.params as RootStackParamList['Chat'] | undefined)
    ?.acneScanData;
  const initialMessage = (
    route.params as RootStackParamList['Chat'] | undefined
  )?.initialMessage;
  const routeSessionId = (
    route.params as RootStackParamList['Chat'] | undefined
  )?.sessionId;
  const [inputText, setInputText] = useState('');
  const [dynamicQuestions, setDynamicQuestions] = useState<string[]>([]);
  const [suggestionsRefreshKey, setSuggestionsRefreshKey] = useState(0);
  // On Android API 35+ (edge-to-edge) the OS no longer shrinks the viewport
  // when the keyboard appears. Track height manually and apply as marginBottom.
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(0);
  const [inputBarHeight, setInputBarHeight] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const sessionIdRef = useRef<string>(
    routeSessionId ?? `session_${Date.now()}`,
  );
  const streamScrollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const isAtBottomRef = useRef(true);
  const previousReasoningEnabledRef = useRef(reasoningEnabled);
  const isFocusedRef = useRef(false);
  const isGeneratingRef = useRef(isGenerating);
  const messagesLengthRef = useRef(messages.length);
  const isModelLoadedRef = useRef(isModelLoaded);
  const pendingInitialMessageRef = useRef<string | null>(null);
  const questionsRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  messagesLengthRef.current = messages.length;
  isModelLoadedRef.current = isModelLoaded;
  isGeneratingRef.current = isGenerating;

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', e => {
      setAndroidKeyboardHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setAndroidKeyboardHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Scroll to the real native bottom by passing a huge offset.
  // VirtualizedList.scrollToEnd() uses getCellMetricsApprox() which lags during
  // streaming — the JS-computed target is always slightly above the actual bottom.
  // scrollToOffset with a huge value lets the native ScrollView clamp to the
  // true content bottom, bypassing the stale JS metric entirely.
  const scrollToActualBottom = useCallback((animated = false) => {
    flatListRef.current?.scrollToOffset({ offset: 99999, animated });
  }, []);

  const handleInputContainerLayout = useCallback((event: LayoutChangeEvent) => {
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setInputBarHeight(currentHeight =>
      currentHeight === nextHeight ? currentHeight : nextHeight,
    );
  }, []);

  // Track whether the user has manually scrolled away from the bottom.
  // Auto-scroll is suppressed if they scroll up while a response is streaming.
  const handleScroll = useCallback(
    (event: {
      nativeEvent: {
        contentOffset: { y: number };
        contentSize: { height: number };
        layoutMeasurement: { height: number };
      };
    }) => {
      const { contentOffset, contentSize, layoutMeasurement } =
        event.nativeEvent;
      const distanceFromBottom =
        contentSize.height - layoutMeasurement.height - contentOffset.y;
      isAtBottomRef.current = distanceFromBottom < 80;
    },
    [],
  );

  const fallbackQuestions = useMemo<string[]>(
    () => t('chat.quickSuggestions', { returnObjects: true }) as string[],
    [t],
  );

  // Generate dynamic questions when model is ready; show cached immediately,
  // then always refresh in background and save result to cache.
  // After each successful generation, an 8s timeout schedules the next one —
  // this is intentionally chain-based (not interval-based) so a generation is
  // never cancelled mid-flight by a timer tick.
  useEffect(() => {
    if (!isModelLoaded || messages.length > 0) return;

    // Show cached questions immediately to avoid blank flash during refresh
    const cached = getCachedDynamicQuestions();
    if (cached && cached.length > 0) {
      setDynamicQuestions(cached);
    }

    let cancelled = false;
    const gen = generateDynamicQuestions(language, {
      responseQuality,
    });
    gen.promise
      .then(qs => {
        if (!cancelled && qs.length > 0) {
          setDynamicQuestions(qs);
          setCachedDynamicQuestions(qs);
          // Schedule next refresh AFTER this one completes so we never cancel
          // an in-flight generation.
          questionsRefreshTimerRef.current = setTimeout(() => {
            questionsRefreshTimerRef.current = null;
            if (
              isFocusedRef.current &&
              messagesLengthRef.current === 0 &&
              isModelLoadedRef.current
            ) {
              setSuggestionsRefreshKey(key => key + 1);
            }
          }, 8000);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      gen.cancel();
      if (questionsRefreshTimerRef.current) {
        clearTimeout(questionsRefreshTimerRef.current);
        questionsRefreshTimerRef.current = null;
      }
    };
  }, [
    isModelLoaded,
    language,
    messages.length,
    responseQuality,
    suggestionsRefreshKey,
  ]);

  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      if (messagesLengthRef.current === 0) {
        setSuggestionsRefreshKey(key => key + 1);
      }
      return () => {
        isFocusedRef.current = false;
        if (questionsRefreshTimerRef.current) {
          clearTimeout(questionsRefreshTimerRef.current);
          questionsRefreshTimerRef.current = null;
        }
        // Cancel any ongoing generation when leaving the screen (e.g. pressing back).
        if (isGeneratingRef.current) {
          stopGeneration();
          llmQueue.cancelAll();
          dispatch(markLastMessageCancelled());
          dispatch(setGenerating(false));
        }
      };
    }, [dispatch]),
  );

  const quickSuggestions = useMemo(
    () =>
      (dynamicQuestions.length > 0 ? dynamicQuestions : fallbackQuestions).map(
        stripMarkdown,
      ),
    [dynamicQuestions, fallbackQuestions],
  );

  useEffect(() => {
    previousReasoningEnabledRef.current = reasoningEnabled;
  }, [reasoningEnabled]);

  useEffect(() => {
    setKeepScreenOn(true);
    return () => {
      setKeepScreenOn(false);
    };
  }, []);

  // During streaming: run an interval that reliably scrolls to the native bottom
  // every 50 ms.  The interval approach is immune to the stale-metrics problem
  // that plagues scrollToEnd() / requestAnimationFrame chains.
  // After streaming ends: a short timeout then a final animated scroll down.
  useEffect(() => {
    if (isGenerating) {
      isAtBottomRef.current = true; // always follow a new generation
      scrollToActualBottom(false);
      streamScrollIntervalRef.current = setInterval(() => {
        if (isAtBottomRef.current) {
          scrollToActualBottom(false);
        }
      }, 50);
    } else {
      if (streamScrollIntervalRef.current != null) {
        clearInterval(streamScrollIntervalRef.current);
        streamScrollIntervalRef.current = null;
      }
      // Final scroll after suggestions / content settle
      const timer = setTimeout(() => scrollToActualBottom(true), 150);
      return () => clearTimeout(timer);
    }
    return () => {
      if (streamScrollIntervalRef.current != null) {
        clearInterval(streamScrollIntervalRef.current);
        streamScrollIntervalRef.current = null;
      }
    };
  }, [isGenerating, scrollToActualBottom]);

  // Scroll when a new message is added (user send / new chat flow)
  useEffect(() => {
    if (messages.length > 0) {
      scrollToActualBottom(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);

  // Re-scroll when keyboard or input bar resizes
  useEffect(() => {
    if (messages.length === 0) return;
    scrollToActualBottom(false);
  }, [
    androidKeyboardHeight,
    inputBarHeight,
    messages.length,
    scrollToActualBottom,
  ]);

  // Load existing session messages if resuming a saved session
  useEffect(() => {
    if (!routeSessionId) return;
    dispatch(setActiveSessionId(routeSessionId));
    chatStorage.getMessages(routeSessionId).then(saved => {
      if (saved.length > 0) {
        dispatch(clearChat());
        saved.forEach(m => dispatch(addMessage(m)));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeSessionId]);

  // Auto-save session after generation completes
  useEffect(() => {
    if (isGenerating || messages.length === 0) return;
    chatStorage.saveSession(sessionIdRef.current, messages);
  }, [isGenerating, messages]);

  // Auto-generate acne info on first load if scan data provided.
  // When an initialMessage is passed (e.g. from AssistantScreen), start a fresh
  // chat session so the question is always sent regardless of prior conversation.
  // We use a ref so that handleSend (which has its own stale-closure deps) is
  // only called AFTER clearChat has settled and handleSend is re-created.
  useEffect(() => {
    if (!isModelLoaded) return;

    if (initialMessage) {
      if (messages.length > 0) {
        pendingInitialMessageRef.current = initialMessage;
        dispatch(clearChat());
        return;
      }
      // messages already empty — send now
      pendingInitialMessageRef.current = null;
      handleSend(initialMessage);
      return;
    }

    if (messages.length > 0) return;
    if (acneScanData && acneScanData.length > 0) {
      generateAcneInfo(acneScanData);
    } else if (acneTypes && acneTypes.length > 0) {
      generateAcneInfo(acneTypes.map(type => ({ type, percent: 0 })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModelLoaded, acneScanData, acneTypes, initialMessage]);

  // After clearChat settles (messages.length becomes 0), fire the pending message.
  useEffect(() => {
    if (
      messages.length === 0 &&
      pendingInitialMessageRef.current &&
      isModelLoaded
    ) {
      const msg = pendingInitialMessageRef.current;
      pendingInitialMessageRef.current = null;
      handleSend(msg);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length, isModelLoaded]);

  const generateAcneInfo = useCallback(
    async (scanData: { type: string; percent: number }[]) => {
      const targetLanguage = language;
      const userMsg: ChatMessage = {
        id: `msg_${Date.now()}_user`,
        role: 'user',
        content: t('chat.askingAbout', {
          types: scanData.map(item => t(`acneTypes.${item.type}`)).join(', '),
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
        const ready = await initChat(getLoadedModelSize() ?? chatModel);
        if (!ready) {
          dispatch(updateLastMessage(t('chat.generationFailed')));
          dispatch(setGenerating(false));
          return;
        }

        // Include percent in the list passed to the LLM so it can reference exact numbers
        const typesWithPercent = scanData
          .filter(item => item.percent > 0)
          .map(
            item =>
              `${t(`acneTypes.${item.type}`)} (${item.percent.toFixed(1)}%)`,
          );
        const typesForLlm =
          typesWithPercent.length > 0
            ? typesWithPercent
            : scanData.map(item => t(`acneTypes.${item.type}`));
        const { promise } = getAcneInfo(
          typesForLlm,
          targetLanguage,
          (cleaned: string) => {
            dispatch(updateLastMessage(cleaned));
          },
          {
            responseQuality,
            targetLanguage,
            reasoning: reasoningEnabled,
            onThinking: (thinking: string) => {
              dispatch(updateLastMessageThinking(thinking));
            },
          },
        );
        const responseText = await promise;
        dispatch(setGenerating(false));
        const { promise: sugPromise } = generateSuggestions(
          responseText,
          targetLanguage,
          { responseQuality },
        );
        const chips = await sugPromise;
        dispatch(setSuggestions(chips.filter(s => !s.includes('##'))));
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        dispatch(updateLastMessage(t('chat.generationFailed')));
        dispatch(setError(String(err)));
        dispatch(setGenerating(false));
      }
    },
    [dispatch, t, language, chatModel, responseQuality, reasoningEnabled],
  );

  const handleSend = useCallback(
    async (overrideText?: string) => {
      const text = (overrideText ?? inputText).trim();
      if (!text || isGenerating) return;
      const targetLanguage = language;
      setInputText('');
      dispatch(setSuggestions([]));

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

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_assistant`,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
      };
      dispatch(addMessage(assistantMsg));
      dispatch(setGenerating(true));

      try {
        const ready = await initChat(getLoadedModelSize() ?? chatModel);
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
            reasoning: reasoningEnabled,
            onThinking: (thinking: string) => {
              dispatch(updateLastMessageThinking(thinking));
            },
          },
        ).promise;
        dispatch(setGenerating(false));
        const { promise: sugPromise } = generateSuggestions(
          responseText,
          targetLanguage,
          { responseQuality },
        );
        const chips = await sugPromise;
        dispatch(setSuggestions(chips.filter(s => !s.includes('##'))));
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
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
      reasoningEnabled,
    ],
  );

  const handleGoBack = () => navigation.goBack();

  const handleNewChat = useCallback(() => {
    sessionIdRef.current = `session_${Date.now()}`;
    dispatch(setActiveSessionId(null));
    dispatch(clearChat());
  }, [dispatch]);

  const handleStopGeneration = useCallback(() => {
    stopGeneration();
    llmQueue.cancelAll();
    dispatch(markLastMessageCancelled());
    dispatch(setGenerating(false));
  }, [dispatch]);

  const handleSendSuggestion = useCallback(
    (suggestion: string) => {
      handleSend(suggestion);
    },
    [handleSend],
  );

  const handleRegenerate = useCallback(
    async (cancelledMsg: ChatMessage) => {
      if (isGenerating) return;
      const cancelledIndex = messages.findIndex(m => m.id === cancelledMsg.id);
      if (cancelledIndex === -1) return;

      // Build history from messages before the cancelled assistant message.
      const historyForLlm = messages
        .slice(0, cancelledIndex)
        .filter(m => m.role !== 'system')
        .map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }));

      const targetLanguage = language;

      // Replace the cancelled message slot with a fresh empty one.
      dispatch(removeLastMessage());
      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_assistant`,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
      };
      dispatch(addMessage(assistantMsg));
      dispatch(setGenerating(true));

      try {
        const ready = await initChat(getLoadedModelSize() ?? chatModel);
        if (!ready) {
          dispatch(updateLastMessage(t('chat.generationFailed')));
          dispatch(setGenerating(false));
          return;
        }

        const responseText = await sendMessage(
          historyForLlm,
          targetLanguage,
          (cleaned: string) => {
            dispatch(updateLastMessage(cleaned));
          },
          {
            responseQuality,
            targetLanguage,
            reasoning: reasoningEnabled,
            onThinking: (thinking: string) => {
              dispatch(updateLastMessageThinking(thinking));
            },
          },
        ).promise;
        dispatch(setGenerating(false));
        const { promise: sugPromise } = generateSuggestions(
          responseText,
          targetLanguage,
          { responseQuality },
        );
        const chips = await sugPromise;
        dispatch(setSuggestions(chips.filter(s => !s.includes('##'))));
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        dispatch(updateLastMessage(t('chat.generationFailed')));
        dispatch(setError(String(err)));
        dispatch(setGenerating(false));
      }
    },
    [
      isGenerating,
      messages,
      language,
      dispatch,
      chatModel,
      t,
      responseQuality,
      reasoningEnabled,
    ],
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
    (text: string, textColor: string, accentColor: string) => {
      const cleaned = text.replace(/\n{3,}/g, '\n\n');
      const lines = cleaned.split('\n');
      const elements: React.ReactNode[] = [];

      let i = 0;
      while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trimStart();

        // Empty line → paragraph gap
        if (trimmed === '') {
          elements.push(<View key={`gap-${i}`} style={{ height: 6 }} />);
          i++;
          continue;
        }

        // Headings: #, ##, ###
        if (/^#{1,3}\s/.test(trimmed)) {
          const level = trimmed.match(/^(#+)/)?.[1].length ?? 1;
          const heading = trimmed.replace(/^#+\s/, '');
          const isH1 = level === 1;
          elements.push(
            <View key={`h-${i}`} style={styles.mdHeadingRow}>
              <Text
                style={[
                  styles.mdHeading,
                  { color: textColor, fontSize: isH1 ? 16 : 14 },
                ]}>
                {renderInline(heading, textColor)}
              </Text>
            </View>,
          );
          i++;
          continue;
        }

        // Blockquote: > ...
        if (/^>\s?/.test(trimmed)) {
          const content = trimmed.replace(/^>\s?/, '');
          elements.push(
            <View
              key={`bq-${i}`}
              style={[
                styles.mdBlockquote,
                {
                  borderLeftColor: accentColor,
                  backgroundColor: accentColor + '18',
                },
              ]}>
              <Text style={[styles.mdBlockquoteText, { color: textColor }]}>
                {renderInline(content, textColor)}
              </Text>
            </View>,
          );
          i++;
          continue;
        }

        // Bullet: -, •, *
        if (/^[-•*]\s/.test(trimmed)) {
          const content = trimmed.replace(/^[-•*]\s/, '');
          elements.push(
            <View key={`ul-${i}`} style={styles.mdBulletRow}>
              <Text style={[styles.mdBulletDot, { color: accentColor }]}>
                {'\u2022'}
              </Text>
              <Text style={[styles.mdBulletText, { color: textColor }]}>
                {renderInline(content, textColor)}
              </Text>
            </View>,
          );
          i++;
          continue;
        }

        // Numbered list: 1. 2) etc.
        if (/^\d+[.)]\s/.test(trimmed)) {
          const marker = trimmed.match(/^(\d+[.)])/)?.[1] ?? '';
          const content = trimmed.replace(/^\d+[.)]\s/, '');
          elements.push(
            <View key={`ol-${i}`} style={styles.mdBulletRow}>
              <Text style={[styles.mdBulletDot, { color: accentColor }]}>
                {marker}
              </Text>
              <Text style={[styles.mdBulletText, { color: textColor }]}>
                {renderInline(content, textColor)}
              </Text>
            </View>,
          );
          i++;
          continue;
        }

        // Table: | col | col |
        if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
          // Collect all contiguous table lines
          const tableLines: string[] = [];
          while (i < lines.length) {
            const tl = lines[i].trim();
            if (tl.startsWith('|') && tl.endsWith('|')) {
              tableLines.push(tl);
              i++;
            } else {
              break;
            }
          }

          // Parse rows, skip separator lines (|---|---|)
          const rows: string[][] = [];
          for (const tl of tableLines) {
            if (/^\|[\s\-:|]+\|$/.test(tl)) continue;
            const cells = tl
              .slice(1, -1)
              .split('|')
              .map(c => c.trim());
            rows.push(cells);
          }

          if (rows.length > 0) {
            const headerRow = rows[0];
            const bodyRows = rows.slice(1);
            const colCount = headerRow.length;

            elements.push(
              <View
                key={`tbl-${i}`}
                style={{
                  borderWidth: 1,
                  borderColor: accentColor + '40',
                  borderRadius: 8,
                  overflow: 'hidden',
                  marginVertical: 4,
                }}>
                {/* Header */}
                <View
                  style={{
                    flexDirection: 'row',
                    backgroundColor: accentColor + '18',
                  }}>
                  {headerRow.map((cell, ci) => (
                    <View
                      key={`th-${ci}`}
                      style={{
                        flex: 1,
                        paddingVertical: 6,
                        paddingHorizontal: 8,
                        borderRightWidth: ci < colCount - 1 ? 1 : 0,
                        borderRightColor: accentColor + '30',
                      }}>
                      <Text
                        style={{
                          ...Typography.small,
                          fontWeight: '700',
                          color: textColor,
                        }}>
                        {cell}
                      </Text>
                    </View>
                  ))}
                </View>
                {/* Body rows */}
                {bodyRows.map((row, ri) => (
                  <View
                    key={`tr-${ri}`}
                    style={{
                      flexDirection: 'row',
                      borderTopWidth: 1,
                      borderTopColor: accentColor + '20',
                    }}>
                    {row.slice(0, colCount).map((cell, ci) => (
                      <View
                        key={`td-${ci}`}
                        style={{
                          flex: 1,
                          paddingVertical: 5,
                          paddingHorizontal: 8,
                          borderRightWidth: ci < colCount - 1 ? 1 : 0,
                          borderRightColor: accentColor + '20',
                        }}>
                        <Text
                          style={{
                            ...Typography.small,
                            color: textColor,
                          }}>
                          {renderInline(cell, textColor)}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>,
            );
          }
          continue;
        }

        // Regular paragraph
        elements.push(
          <Text
            key={`p-${i}`}
            style={[styles.messageText, { color: textColor }]}>
            {renderInline(line, textColor)}
          </Text>,
        );
        i++;
      }

      return elements;
    },
    [renderInline],
  );

  const renderMessage = ({
    item,
    index,
  }: {
    item: ChatMessage;
    index: number;
  }) => {
    const isUser = item.role === 'user';
    const textColor = isUser ? colors.white : colors.textPrimary;
    const safeContent = cleanResponse(item.content);
    const safeThinking = cleanResponse(item.thinking ?? '');
    const isStreaming =
      isGenerating && !isUser && index === messages.length - 1;
    const isCancelled = item.cancelled === true;
    return (
      <View
        style={[
          styles.messageRow,
          isUser ? styles.messageRowUser : styles.messageRowAssistant,
        ]}>
        <View
          style={[
            styles.messageBubble,
            isUser
              ? { backgroundColor: colors.primary }
              : { backgroundColor: colors.surface },
          ]}>
          {reasoningEnabled && safeThinking ? (
            <ThinkingPanel thinking={safeThinking} isStreaming={isStreaming} />
          ) : null}
          {safeContent ? (
            isUser ? (
              <Text
                style={[
                  styles.messageText,
                  styles.userMessageText,
                  { color: textColor },
                ]}>
                {safeContent}
              </Text>
            ) : (
              <View style={styles.assistantContent}>
                {renderFormattedText(safeContent, textColor, colors.primary)}
              </View>
            )
          ) : isCancelled ? (
            <Text
              style={[
                styles.messageText,
                { color: colors.textHint, fontStyle: 'italic' },
              ]}>
              {'—'}
            </Text>
          ) : (
            <TypingDots color={colors.textHint} />
          )}
        </View>
        {!isUser && isCancelled && !isGenerating && (
          <TouchableOpacity
            onPress={() => handleRegenerate(item)}
            style={styles.retryRow}
            activeOpacity={0.7}>
            <RotateCcw size={13} color={colors.textHint} strokeWidth={2} />
            <Text style={[styles.retryText, { color: colors.textHint }]}>
              {t('common.tryAgain')}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  // iOS: KAV padding behavior handles everything.
  // Android: no KAV behavior (adjustResize is unreliable); marginBottom does the work.
  const wrapperProps =
    Platform.OS === 'ios'
      ? {
          behavior: 'padding' as const,
          keyboardVerticalOffset: insets.top + 56,
        }
      : {};

  return (
    <KeyboardAvoidingView
      style={[
        styles.container,
        { backgroundColor: colors.background },
        Platform.OS === 'android' && androidKeyboardHeight > 0
          ? { marginBottom: androidKeyboardHeight }
          : null,
      ]}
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

      {/* Messages */}
      {messages.length === 0 ? (
        <EmptyChatState
          colors={colors}
          dynamicQuestions={dynamicQuestions}
          isGenerating={isGenerating}
          isModelLoaded={isModelLoaded}
          onSend={handleSend}
          quickSuggestions={quickSuggestions}
          t={t}
        />
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          extraData={messages[messages.length - 1]?.content}
          renderItem={renderMessage}
          keyExtractor={item => item.id}
          onScroll={handleScroll}
          scrollEventThrottle={50}
          style={styles.messageListScroll}
          contentContainerStyle={[
            styles.messageList,
            {
              paddingBottom: Math.max(inputBarHeight + Spacing.xl, Spacing.xxl),
            },
          ]}
          ListFooterComponent={
            <View>
              {suggestions.length > 0 && !isGenerating ? (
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
              ) : null}
              <View style={{ height: Math.max(inputBarHeight, Spacing.xl) }} />
            </View>
          }
          keyboardShouldPersistTaps="handled"
        />
      )}

      {/* Input */}
      <View
        onLayout={handleInputContainerLayout}
        style={[
          styles.inputContainer,
          {
            paddingBottom: (insets.bottom || Spacing.sm) + Spacing.sm,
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
  messageListScroll: {
    flex: 1,
  },
  // Each message is wrapped in a full-width row so maxWidth is resolved
  // against the row width (not the bubble's own shrink-to-content size),
  // ensuring text inside always wraps correctly.
  messageRow: {
    width: '100%',
    marginBottom: Spacing.sm,
    paddingHorizontal: 1,
  },
  messageRowUser: {
    alignItems: 'flex-end',
  },
  messageRowAssistant: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    width: '100%',
    maxWidth: '80%',
    minWidth: 56,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    overflow: 'hidden',
    ...Shadow.sm,
  },
  // Inner container for assistant formatted content — must stretch to fill
  // the bubble so Text nodes have a definite width to wrap against.
  assistantContent: {
    alignSelf: 'stretch',
    width: '100%',
    minWidth: 0,
  },
  messageBubbleUser: {
    // kept for any external references
  },
  messageBubbleAssistant: {
    // kept for any external references
  },
  messageText: {
    ...Typography.body,
    lineHeight: 22,
    flexShrink: 1,
    minWidth: 0,
  },
  userMessageText: {
    width: '100%',
  },
  // ── Markdown elements ─────────────────────────────────────────────
  mdHeadingRow: {
    marginTop: Spacing.sm,
    marginBottom: 2,
  },
  mdHeading: {
    ...Typography.body,
    fontWeight: '700',
    lineHeight: 22,
    flexShrink: 1,
  },
  mdBlockquote: {
    borderLeftWidth: 3,
    borderRadius: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    marginVertical: 4,
  },
  mdBlockquoteText: {
    ...Typography.small,
    fontStyle: 'italic',
    lineHeight: 20,
    flexShrink: 1,
  },
  mdBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 1,
    gap: 4,
    width: '100%',
    minWidth: 0,
  },
  mdBulletDot: {
    ...Typography.body,
    fontSize: 18,
    lineHeight: 22,
    width: 16,
    textAlign: 'center',
  },
  mdBulletText: {
    ...Typography.body,
    lineHeight: 22,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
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
  emptyStateScroll: {
    flex: 1,
  },
  emptyStateContent: {
    flexGrow: 1,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xl * 2,
  },
  emptyLogo: {
    width: 140,
    height: 140,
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
  retryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  retryText: {
    ...Typography.small,
  },
});

export default ChatScreen;
