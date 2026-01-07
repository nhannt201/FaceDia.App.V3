/**
 * Safely navigate after current interactions complete
 * Uses requestIdleCallback instead of deprecated InteractionManager
 *
 * requestIdleCallback allows the callback to be executed when the browser is idle,
 * which is more efficient than setTimeout for navigation tasks
 */
export const safeNavigate = (
  navigation: any,
  routeName: string,
  params?: any,
) => {
  // Use requestIdleCallback for optimal performance
  // Falls back to setTimeout for environments that don't support it
  if (typeof requestIdleCallback !== 'undefined') {
    requestIdleCallback(() => {
      navigation.navigate(routeName, params);
    });
  } else {
    setTimeout(() => {
      navigation.navigate(routeName, params);
    }, 0);
  }
};
