import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import {
  ChevronRight,
  MessageCircle,
  Search,
  Sparkles,
} from 'lucide-react-native';
import { ScreenName } from '@/navigation/ScreenName';
import { chatStorage } from '@/services/storage';
import { generateDynamicQuestions } from '@/services/chatService';
import {
  getCachedDynamicQuestions,
  setCachedDynamicQuestions,
} from '@/services/prefetchCache';
import { setSessions, removeSession } from '@/store/slices/chatSlice';
import { AppDispatch, RootState } from '@/store/store';
import { useThemeColors, useIsDarkMode } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius } from '@/theme/spacing';
import { stripMarkdown } from '@/utils/textClean';
import LottieView from 'lottie-react-native';
import type { RootStackParamList, ChatSession } from '@/types';

const AssistantScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isDark = useIsDarkMode();
  const dispatch = useDispatch<AppDispatch>();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const sessions = useSelector((s: RootState) => s.chat.sessions);
  const isModelLoaded = useSelector((s: RootState) => s.chat.isModelLoaded);
  const language = useSelector((s: RootState) => s.settings.language);
  const responseQuality = useSelector(
    (s: RootState) => s.settings.responseQuality,
  );
  const inputRef = useRef<TextInput>(null);
  const isFocusedRef = useRef(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pageRef = useRef(0);
  const hasMoreRef = useRef(false);
  const loadingMoreRef = useRef(false);

  const [dynamicQuestions, setDynamicQuestions] = useState<string[]>([]);
  const [chipAnims, setChipAnims] = useState<Animated.Value[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);

  const fallbackQuestions = useMemo<string[]>(
    () => t('chat.quickSuggestions', { returnObjects: true }) as string[],
    [t],
  );

  const questions = useMemo(
    () =>
      (dynamicQuestions.length > 0 ? dynamicQuestions : fallbackQuestions)
        .map(stripMarkdown)
        .slice(0, 3),
    [dynamicQuestions, fallbackQuestions],
  );

  const loadSessions = useCallback(
    async (page = 0) => {
      const result = await chatStorage.getSessions(page);
      hasMoreRef.current = result.hasMore;
      if (page === 0) {
        dispatch(setSessions(result.sessions));
      } else {
        dispatch(
          setSessions([
            ...sessions,
            ...result.sessions.filter(
              s => !sessions.some(existing => existing.id === s.id),
            ),
          ]),
        );
      }
    },
    [dispatch, sessions],
  );

  // Reload sessions + reset on focus
  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      pageRef.current = 0;
      loadSessions(0);
      return () => {
        isFocusedRef.current = false;
        if (refreshTimerRef.current) {
          clearTimeout(refreshTimerRef.current);
          refreshTimerRef.current = null;
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dispatch]),
  );

  const handleLoadMore = useCallback(async () => {
    if (!hasMoreRef.current || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    pageRef.current += 1;
    await loadSessions(pageRef.current);
    loadingMoreRef.current = false;
    setLoadingMore(false);
  }, [loadSessions]);

  // Generate dynamic questions
  useFocusEffect(
    useCallback(() => {
      if (!isModelLoaded) return;

      const cached = getCachedDynamicQuestions();
      if (cached && cached.length > 0) {
        setDynamicQuestions(cached);
      }

      let cancelled = false;
      const gen = generateDynamicQuestions(language, { responseQuality });
      gen.promise
        .then(qs => {
          if (!cancelled && qs.length > 0) {
            setDynamicQuestions(qs);
            setCachedDynamicQuestions(qs);
            refreshTimerRef.current = setTimeout(() => {
              refreshTimerRef.current = null;
              if (isFocusedRef.current && isModelLoaded) {
                const gen2 = generateDynamicQuestions(language, {
                  responseQuality,
                });
                gen2.promise
                  .then(qs2 => {
                    if (qs2.length > 0) {
                      setDynamicQuestions(qs2);
                      setCachedDynamicQuestions(qs2);
                    }
                  })
                  .catch(() => {});
              }
            }, 10000);
          }
        })
        .catch(() => {});

      return () => {
        cancelled = true;
        gen.cancel();
        if (refreshTimerRef.current) {
          clearTimeout(refreshTimerRef.current);
          refreshTimerRef.current = null;
        }
      };
    }, [isModelLoaded, language, responseQuality]),
  );

  // Animate question chips
  useEffect(() => {
    if (questions.length === 0) {
      setChipAnims([]);
      return;
    }
    const newAnims = questions.map(() => new Animated.Value(0));
    setChipAnims(newAnims);
    const timer = setTimeout(() => {
      Animated.stagger(
        100,
        newAnims.map(value =>
          Animated.timing(value, {
            toValue: 1,
            duration: 350,
            useNativeDriver: true,
          }),
        ),
      ).start();
    }, 200);
    return () => clearTimeout(timer);
  }, [questions]);

  const handleSubmit = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      inputRef.current?.clear();
      navigation.navigate(ScreenName.CHAT as 'Chat', {
        initialMessage: trimmed,
      });
    },
    [navigation],
  );

  const handleSessionPress = useCallback(
    (session: ChatSession) => {
      navigation.navigate(ScreenName.CHAT as 'Chat', {
        sessionId: session.id,
      });
    },
    [navigation],
  );

  const handleSessionLongPress = useCallback(
    (session: ChatSession) => {
      Alert.alert(t('assistant.deleteChat'), t('assistant.deleteChatConfirm'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            await chatStorage.deleteSession(session.id);
            dispatch(removeSession(session.id));
          },
        },
      ]);
    },
    [dispatch, t],
  );

  const handleQuestionPress = useCallback(
    (question: string) => {
      navigation.navigate(ScreenName.CHAT as 'Chat', {
        initialMessage: question,
      });
    },
    [navigation],
  );

  const formatTime = useCallback(
    (ts: number) => {
      const now = Date.now();
      const diff = now - ts;
      const secs = Math.floor(diff / 1000);
      if (secs < 60) {
        return language === 'vi' ? 'Vừa xong' : 'Just now';
      }
      const mins = Math.floor(secs / 60);
      if (mins < 60) {
        return language === 'vi' ? `${mins} phút trước` : `${mins}m ago`;
      }
      const hours = Math.floor(mins / 60);
      if (hours < 24) {
        return language === 'vi' ? `${hours} giờ trước` : `${hours}h ago`;
      }
      const days = Math.floor(hours / 24);
      if (days < 7) {
        return language === 'vi' ? `${days} ngày trước` : `${days}d ago`;
      }
      if (days < 30) {
        const weeks = Math.floor(days / 7);
        return language === 'vi' ? `${weeks} tuần trước` : `${weeks}w ago`;
      }
      const months = Math.floor(days / 30);
      if (months < 12) {
        return language === 'vi' ? `${months} tháng trước` : `${months}mo ago`;
      }
      const date = new Date(ts);
      return language === 'vi'
        ? `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`
        : `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
    },
    [language],
  );

  const renderSession = useCallback(
    ({ item }: { item: ChatSession }) => (
      <TouchableOpacity
        style={styles.sessionCard}
        onPress={() => handleSessionPress(item)}
        onLongPress={() => handleSessionLongPress(item)}
        activeOpacity={0.7}
        delayLongPress={400}>
        <View style={styles.sessionIcon}>
          <MessageCircle size={18} color={colors.primary} strokeWidth={1.8} />
        </View>
        <View style={styles.sessionContent}>
          <View style={styles.sessionHeader}>
            <Text style={styles.sessionTitle} numberOfLines={1}>
              {stripMarkdown(item.title)}
            </Text>
            <Text style={styles.sessionTime}>{formatTime(item.timestamp)}</Text>
          </View>
          <View style={styles.sessionFooter}>
            <Text style={styles.sessionPreview} numberOfLines={2}>
              {stripMarkdown(item.lastMessage)}
            </Text>
            <Text style={styles.sessionCount}>
              {t('assistant.messages', { count: item.messageCount })}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    ),
    [colors, styles, handleSessionPress, handleSessionLongPress, formatTime, t],
  );

  const listFooter = useMemo(
    () =>
      loadingMore ? (
        <ActivityIndicator
          size="small"
          color={colors.textHint}
          style={styles.loadingMore}
        />
      ) : null,
    [loadingMore, colors, styles],
  );

  const suggestionsHeader = useMemo(
    () => (
      <View>
        {questions.length > 0 ? (
          <View style={styles.suggestionsCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconBg}>
                <Sparkles size={12} color={colors.primary} strokeWidth={2.5} />
              </View>
              <Text style={styles.sectionTitle}>
                {t('assistant.suggestedTopics')}
              </Text>
            </View>
            <View style={styles.chipsContent}>
              {questions.map((question, index) => (
                <Animated.View
                  key={`${question.slice(0, 20)}-${index}`}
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
                      : { opacity: 0 }
                  }>
                  <TouchableOpacity
                    style={styles.chip}
                    onPress={() => handleQuestionPress(question)}
                    activeOpacity={0.7}>
                    <MessageCircle
                      size={14}
                      color={colors.primary}
                      strokeWidth={1.5}
                    />
                    <Text style={styles.chipText} numberOfLines={1}>
                      {question}
                    </Text>
                    <ChevronRight
                      size={14}
                      color={colors.textHint}
                      strokeWidth={1.5}
                    />
                  </TouchableOpacity>
                </Animated.View>
              ))}
            </View>
          </View>
        ) : null}
        {sessions.length > 0 ? (
          <View style={styles.historySectionHeader}>
            <Text style={styles.historySectionTitle}>
              {t('assistant.recentChats')}
            </Text>
            <View style={styles.historyBadge}>
              <Text style={styles.historyBadgeText}>{sessions.length}</Text>
            </View>
          </View>
        ) : null}
      </View>
    ),
    [
      questions,
      chipAnims,
      colors,
      styles,
      handleQuestionPress,
      t,
      sessions.length,
    ],
  );

  const emptyState = useMemo(
    () => (
      <View style={styles.emptyContainer}>
        <LottieView
          source={
            isDark
              ? require('@/assets/animations/scandark.json')
              : require('@/assets/animations/scanlight.json')
          }
          autoPlay
          loop
          style={styles.emptyLottie}
        />
        <Text style={styles.emptyHint}>{t('assistant.noHistory')}</Text>
        <Text style={styles.emptySubHint}>{t('assistant.noHistoryHint')}</Text>
      </View>
    ),
    [styles, t, isDark],
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Search / Ask bar */}
      <View style={styles.searchBar}>
        <Search size={18} color={colors.textHint} strokeWidth={2} />
        <TextInput
          ref={inputRef}
          style={styles.searchInput}
          placeholder={t('assistant.searchPlaceholder')}
          placeholderTextColor={colors.textHint}
          returnKeyType="send"
          onSubmitEditing={e => handleSubmit(e.nativeEvent.text)}
          selectionColor={colors.primary}
        />
      </View>

      {/* Suggestions above list, then session list below */}
      <FlatList
        data={sessions}
        renderItem={renderSession}
        keyExtractor={item => item.id}
        contentContainerStyle={[
          styles.listContent,
          sessions.length === 0 && styles.listContentEmpty,
        ]}
        ListHeaderComponent={suggestionsHeader}
        ListEmptyComponent={emptyState}
        ListFooterComponent={listFooter}
        showsVerticalScrollIndicator={false}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        initialNumToRender={15}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews
      />
    </View>
  );
};

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      marginHorizontal: Spacing.lg,
      marginTop: Spacing.md,
      marginBottom: Spacing.sm,
      paddingHorizontal: Spacing.md,
      gap: Spacing.sm,
      height: 44,
    },
    searchInput: {
      ...Typography.body,
      color: colors.textPrimary,
      flex: 1,
      paddingVertical: 0,
    },
    listContent: {
      paddingHorizontal: Spacing.lg,
      paddingBottom: 100,
    },
    listContentEmpty: {
      flexGrow: 1,
    },
    suggestionsCard: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: Spacing.md,
      marginTop: Spacing.xs,
      marginBottom: Spacing.lg,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
      marginBottom: Spacing.md,
    },
    sectionIconBg: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionTitle: {
      ...Typography.captionMedium,
      color: colors.textSecondary,
    },
    chipsContent: {
      gap: Spacing.sm,
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.background,
      borderRadius: BorderRadius.md,
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      gap: Spacing.sm,
    },
    chipText: {
      ...Typography.caption,
      color: colors.textPrimary,
      flex: 1,
    },
    historySectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
      marginBottom: Spacing.md,
    },
    historySectionTitle: {
      ...Typography.captionMedium,
      color: colors.textSecondary,
    },
    historyBadge: {
      backgroundColor: colors.primaryLight,
      borderRadius: BorderRadius.full,
      paddingHorizontal: Spacing.sm,
      paddingVertical: 2,
      minWidth: 22,
      alignItems: 'center',
    },
    historyBadgeText: {
      ...Typography.small,
      color: colors.primary,
      fontFamily: 'Inter-SemiBold',
    },
    sessionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.md,
      marginBottom: Spacing.sm,
      gap: Spacing.md,
    },
    sessionIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sessionContent: {
      flex: 1,
      gap: 2,
    },
    sessionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    sessionTitle: {
      ...Typography.body,
      fontFamily: 'Inter-SemiBold',
      color: colors.textPrimary,
      flex: 1,
      marginRight: Spacing.sm,
    },
    sessionTime: {
      ...Typography.caption,
      color: colors.textHint,
    },
    sessionFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    sessionPreview: {
      ...Typography.caption,
      color: colors.textHint,
      flex: 1,
      marginRight: Spacing.sm,
    },
    sessionCount: {
      ...Typography.caption,
      color: colors.textHint,
    },
    emptyContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: Spacing.xl,
    },
    emptyLottie: {
      width: 120,
      height: 120,
      marginBottom: Spacing.lg,
    },
    emptyHint: {
      ...Typography.subtitle,
      fontFamily: 'Inter-SemiBold',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    emptySubHint: {
      ...Typography.body,
      color: colors.textHint,
      textAlign: 'center',
      marginTop: Spacing.sm,
      paddingHorizontal: Spacing.xl,
    },
    loadingMore: {
      paddingVertical: Spacing.md,
    },
  });

export default AssistantScreen;
