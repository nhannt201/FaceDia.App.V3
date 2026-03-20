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
  ScrollView,
  TouchableOpacity,
  Animated,
} from 'react-native';
import LottieView from 'lottie-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { MessageCircle, Sparkles } from 'lucide-react-native';
import { AppButton } from '@/components';
import { ScreenName } from '@/navigation/ScreenName';
import { generateDynamicQuestions } from '@/services/chatService';
import {
  getCachedDynamicQuestions,
  setCachedDynamicQuestions,
} from '@/services/prefetchCache';
import { RootState } from '@/store/store';
import { useThemeColors } from '@/theme/ThemeProvider';
import { ColorPalette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, BorderRadius } from '@/theme/spacing';
import { stripMarkdown } from '@/utils/textClean';
import type { RootStackParamList } from '@/types';

const AssistantScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const isModelLoaded = useSelector((s: RootState) => s.chat.isModelLoaded);
  const language = useSelector((s: RootState) => s.settings.language);
  const responseQuality = useSelector(
    (s: RootState) => s.settings.responseQuality,
  );

  const [dynamicQuestions, setDynamicQuestions] = useState<string[]>([]);
  const [chipAnims, setChipAnims] = useState<Animated.Value[]>([]);
  const logoAnim = useRef(new Animated.Value(0)).current;
  const buttonAnim = useRef(new Animated.Value(0)).current;
  const lottieRef = useRef<LottieView>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFocusedRef = useRef(false);

  const fallbackQuestions = useMemo<string[]>(
    () => t('chat.quickSuggestions', { returnObjects: true }) as string[],
    [t],
  );

  const questions = useMemo(
    () =>
      (dynamicQuestions.length > 0 ? dynamicQuestions : fallbackQuestions).map(
        stripMarkdown,
      ),
    [dynamicQuestions, fallbackQuestions],
  );

  // Entrance animations
  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      lottieRef.current?.reset();
      lottieRef.current?.play();

      logoAnim.setValue(0);
      buttonAnim.setValue(0);
      Animated.sequence([
        Animated.timing(logoAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(buttonAnim, {
          toValue: 1,
          duration: 350,
          useNativeDriver: true,
        }),
      ]).start();

      return () => {
        isFocusedRef.current = false;
        if (refreshTimerRef.current) {
          clearTimeout(refreshTimerRef.current);
          refreshTimerRef.current = null;
        }
      };
    }, [logoAnim, buttonAnim]),
  );

  // Generate fresh dynamic questions every time the screen gains focus.
  // Show cached questions immediately to avoid blank flash, then replace
  // with freshly generated ones from the LLM.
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
            }, 8000);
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

  // Animate question chips when they change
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

  const handleStartChat = useCallback(() => {
    navigation.navigate(ScreenName.CHAT as 'Chat', {});
  }, [navigation]);

  const handleQuestionPress = useCallback(
    (question: string) => {
      navigation.navigate(ScreenName.CHAT as 'Chat', {
        initialMessage: question,
      });
    },
    [navigation],
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Logo header with animation */}
        <Animated.View
          style={[
            styles.logoSection,
            {
              opacity: logoAnim,
              transform: [
                {
                  scale: logoAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.6, 1],
                  }),
                },
              ],
            },
          ]}>
          <LottieView
            ref={lottieRef}
            source={require('@/assets/animations/logo.json')}
            autoPlay
            loop
            style={styles.logo}
          />
          <Text style={styles.title}>{t('chat.welcomeTitle')}</Text>
          <Text style={styles.subtitle}>{t('chat.welcomeSubtitle')}</Text>
        </Animated.View>

        {/* Start Chat button */}
        <Animated.View
          style={{
            opacity: buttonAnim,
            transform: [
              {
                translateY: buttonAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [20, 0],
                }),
              },
            ],
          }}>
          <AppButton
            title={t('assistant.startChat')}
            onPress={handleStartChat}
            size="lg"
            style={styles.startButton}
          />
        </Animated.View>

        {/* Dynamic questions */}
        {questions.length > 0 && (
          <View style={styles.questionsSection}>
            <View style={styles.sectionHeader}>
              <Sparkles size={16} color={colors.primary} strokeWidth={2} />
              <Text style={styles.sectionTitle}>
                {t('assistant.suggestedTopics')}
              </Text>
            </View>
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
                              outputRange: [12, 0],
                            }),
                          },
                        ],
                      }
                    : { opacity: 0 }
                }>
                <TouchableOpacity
                  style={styles.questionCard}
                  onPress={() => handleQuestionPress(question)}
                  activeOpacity={0.7}>
                  <Text style={styles.questionText}>{question}</Text>
                  <MessageCircle
                    size={14}
                    color={colors.textHint}
                    strokeWidth={1.5}
                  />
                </TouchableOpacity>
              </Animated.View>
            ))}
          </View>
        )}

        {/* AI disclaimer */}
        <Text style={styles.disclaimer}>{t('chat.aiDisclaimer')}</Text>
      </ScrollView>
    </View>
  );
};

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: Spacing.lg,
      paddingBottom: 120,
      alignItems: 'center',
    },
    logoSection: {
      alignItems: 'center',
      paddingTop: Spacing.xxl,
      paddingBottom: Spacing.lg,
    },
    logo: {
      width: 120,
      height: 120,
    },
    title: {
      ...Typography.h2,
      color: colors.textPrimary,
      marginTop: Spacing.sm,
    },
    subtitle: {
      ...Typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: Spacing.xs,
      paddingHorizontal: Spacing.xl,
    },
    startButton: {
      marginTop: Spacing.lg,
      marginBottom: Spacing.xl,
    },
    questionsSection: {
      width: '100%',
      gap: Spacing.sm,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.xs,
      marginBottom: Spacing.xs,
    },
    sectionTitle: {
      ...Typography.subtitle,
      color: colors.textPrimary,
    },
    questionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.lg,
      gap: Spacing.sm,
    },
    questionText: {
      ...Typography.body,
      color: colors.textPrimary,
      flex: 1,
    },
    disclaimer: {
      ...Typography.small,
      color: colors.textHint,
      textAlign: 'center',
      marginTop: Spacing.xxl,
      paddingHorizontal: Spacing.xl,
    },
  });

export default AssistantScreen;
