import { useState, useEffect } from 'react';

/**
 * Reveals `target` one character at a time — typewriter / stream effect.
 * @param target  Full target string to reveal. Pass '' to hide / reset.
 * @param speed   Milliseconds per character (default 18).
 * @param delay   Initial delay in ms before typing starts (default 0).
 */
export function useTypewriter(target: string, speed = 18, delay = 0): string {
    const [displayed, setDisplayed] = useState('');

    useEffect(() => {
        if (!target) {
            setDisplayed('');
            return;
        }
        setDisplayed('');
        let i = 0;
        let interval: ReturnType<typeof setInterval>;
        const start = setTimeout(() => {
            interval = setInterval(() => {
                i++;
                setDisplayed(target.slice(0, i));
                if (i >= target.length) {
                    clearInterval(interval);
                }
            }, speed);
        }, delay);
        return () => {
            clearTimeout(start);
            clearInterval(interval);
        };
    }, [target, speed, delay]);

    return displayed;
}
