import { useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';

const DEFAULT_TIMEOUT = 5 * 60 * 1000; // 5 minutes

export function useInactivityTimeout(timeoutMs: number = DEFAULT_TIMEOUT) {
  const { resetPinVerification, isPinVerified } = useAuth();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const resetTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    if (isPinVerified) {
      timeoutRef.current = setTimeout(() => {
        resetPinVerification();
      }, timeoutMs);
    }
  }, [isPinVerified, resetPinVerification, timeoutMs]);

  useEffect(() => {
    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart'];

    const handleActivity = () => {
      resetTimeout();
    };

    events.forEach((event) => {
      document.addEventListener(event, handleActivity);
    });

    resetTimeout();

    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, handleActivity);
      });

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [resetTimeout]);

  return { resetTimeout };
}
