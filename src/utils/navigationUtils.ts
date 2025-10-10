/**
 * Safely navigate after current interactions complete
 * Uses setTimeout instead of deprecated InteractionManager
 *
 * React Native recommends using setTimeout or requestIdleCallback
 * instead of InteractionManager for long-running tasks
 */
export const safeNavigate = (
  navigation: any,
  routeName: string,
  params?: any,
) => {
  // Use setTimeout to ensure navigation happens after current render cycle
  setTimeout(() => {
    navigation.navigate(routeName, params);
  }, 0);
};
