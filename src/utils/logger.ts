/* Lightweight logger wrapper
 * - debug/info/warn only print in __DEV__
 * - error always prints (so real errors surface)
 */
const logger = {
    debug: (...args: any[]) => {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
            console.log(...args);
        }
    },
    info: (...args: any[]) => {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
            console.info(...args);
        }
    },
    warn: (...args: any[]) => {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
            console.warn(...args);
        }
    },
    error: (...args: any[]) => {
        // Always show errors
        console.error(...args);
    },
};

export default logger;
