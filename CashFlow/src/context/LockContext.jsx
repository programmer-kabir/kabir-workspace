import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import {
  isBiometricsAvailable,
  registerDeviceBiometric,
  verifyDeviceBiometric
} from '../utils/webAuthn';

const LockContext = createContext();

export const useLock = () => useContext(LockContext);

const DEFAULT_TIMEOUT_SECONDS = 30;

const keyFor = (base, uid) => `${base}_${uid || 'guest'}`;

const readUserBool = (base, uid, fallback) => {
  if (!uid) return fallback;
  const val = localStorage.getItem(keyFor(base, uid));
  if (val === null) return fallback;
  return val !== 'false';
};

const readUserTimeout = (uid) => {
  if (!uid) return DEFAULT_TIMEOUT_SECONDS;
  const raw = localStorage.getItem(keyFor('cashflow_lock_timeout', uid));
  if (raw === null) return DEFAULT_TIMEOUT_SECONDS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : DEFAULT_TIMEOUT_SECONDS;
};

const migrateLegacyLockKeysIfNeeded = (uid) => {
  if (!uid) return;
  const isNewSignup = localStorage.getItem('cashflow_new_signup_flag') === 'true';
  if (isNewSignup) {
    localStorage.removeItem('cashflow_new_signup_flag');
    if (localStorage.getItem(keyFor('cashflow_lock_enabled', uid)) === null) {
      localStorage.setItem(keyFor('cashflow_lock_enabled', uid), 'false');
    }
    return;
  }

  const scopedPinKey = keyFor('cashflow_pin', uid);
  const legacyPin = localStorage.getItem('cashflow_pin');
  if (!localStorage.getItem(scopedPinKey) && legacyPin) {
    localStorage.setItem(scopedPinKey, legacyPin);
    const legacyEnabled = localStorage.getItem('cashflow_lock_enabled');
    if (legacyEnabled !== null) {
      localStorage.setItem(keyFor('cashflow_lock_enabled', uid), legacyEnabled);
    }
    const legacyTimeout = localStorage.getItem('cashflow_lock_timeout');
    if (legacyTimeout !== null) {
      localStorage.setItem(keyFor('cashflow_lock_timeout', uid), legacyTimeout);
    }
    const legacyAuto = localStorage.getItem('cashflow_autolock');
    if (legacyAuto !== null) {
      localStorage.setItem(keyFor('cashflow_autolock', uid), legacyAuto);
    }
    const legacyBioEnabled = localStorage.getItem('cashflow_biometric_enabled');
    const legacyBioCred = localStorage.getItem('cashflow_biometric_cred_id');
    if (legacyBioEnabled !== null) {
      localStorage.setItem(keyFor('cashflow_biometric_enabled', uid), legacyBioEnabled);
    }
    if (legacyBioCred) {
      localStorage.setItem(keyFor('cashflow_biometric_cred_id', uid), legacyBioCred);
    }
  }
};

const shouldStartLockedForUser = (uid) => {
  if (!uid) return false;
  if (localStorage.getItem('cashflow_password_verified_unlock') === 'true') {
    return false;
  }

  const pin = localStorage.getItem(keyFor('cashflow_pin', uid));
  const enabled = readUserBool('cashflow_lock_enabled', uid, !!pin);
  if (!enabled || !pin) return false;

  const timeoutSec = readUserTimeout(uid);
  if (timeoutSec === 0) return true;

  const wasUnlocked = localStorage.getItem(keyFor('cashflow_unlocked_session', uid)) === 'true';
  const lastActive = Number(localStorage.getItem(keyFor('cashflow_last_active_at', uid)) || 0);
  if (!wasUnlocked || !lastActive) return true;

  return Date.now() - lastActive >= timeoutSec * 1000;
};

export const LockProvider = ({ children }) => {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid || null;

  const [lockEnabled, setLockEnabled] = useState(false);
  const [lockTimeoutSeconds, setLockTimeoutSeconds] = useState(DEFAULT_TIMEOUT_SECONDS);
  const [autoLockEnabled, setAutoLockEnabled] = useState(true);
  const [isPinLocked, setIsPinLocked] = useState(false);
  const [pendingPinReset, setPendingPinReset] = useState(
    () => localStorage.getItem('cashflow_pending_pin_reset') === 'true'
  );
  const [hasPin, setHasPin] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);

  const lastActivityWriteRef = useRef(0);
  const prevUserUidRef = useRef(null);

  useEffect(() => {
    isBiometricsAvailable().then((avail) => setBiometricSupported(avail));
  }, []);

  const markActivity = useCallback(
    (force = false) => {
      if (!uid) return;
      const now = Date.now();
      if (!force && now - lastActivityWriteRef.current < 1000) return;
      lastActivityWriteRef.current = now;
      localStorage.setItem(keyFor('cashflow_last_active_at', uid), String(now));
    },
    [uid]
  );

  // Sync per-user lock state whenever authenticated user changes
  useEffect(() => {
    const prevUid = prevUserUidRef.current;

    if (!uid) {
      if (prevUid) {
        localStorage.setItem(keyFor('cashflow_unlocked_session', prevUid), 'false');
      }
      setLockEnabled(false);
      setHasPin(false);
      setBiometricEnabled(false);
      setIsPinLocked(false);
      prevUserUidRef.current = null;
      return;
    }

    migrateLegacyLockKeysIfNeeded(uid);

    const storedPin = localStorage.getItem(keyFor('cashflow_pin', uid));
    const userHasPin = !!storedPin;
    const userLockEnabled = readUserBool('cashflow_lock_enabled', uid, userHasPin);
    const userTimeout = readUserTimeout(uid);
    const userAutoLock = readUserBool('cashflow_autolock', uid, true);
    const userBio = localStorage.getItem(keyFor('cashflow_biometric_enabled', uid)) === 'true';

    setHasPin(userHasPin);
    setLockEnabled(userLockEnabled && userHasPin);
    setLockTimeoutSeconds(userTimeout);
    setAutoLockEnabled(userAutoLock);
    setBiometricEnabled(userBio);

    if (localStorage.getItem('cashflow_password_verified_unlock') === 'true') {
      localStorage.removeItem('cashflow_password_verified_unlock');
      localStorage.setItem(keyFor('cashflow_unlocked_session', uid), 'true');
      localStorage.setItem(keyFor('cashflow_last_active_at', uid), String(Date.now()));
      setIsPinLocked(false);
      if (localStorage.getItem('cashflow_pending_pin_reset') === 'true') {
        setPendingPinReset(true);
      }
    } else {
      setIsPinLocked(shouldStartLockedForUser(uid));
    }

    prevUserUidRef.current = uid;
  }, [uid]);

  const unlockApp = useCallback(() => {
    if (!uid) return;
    localStorage.setItem(keyFor('cashflow_unlocked_session', uid), 'true');
    markActivity(true);
    setIsPinLocked(false);
  }, [uid, markActivity]);

  const lockNow = useCallback(() => {
    if (!uid) return;
    const storedPin = localStorage.getItem(keyFor('cashflow_pin', uid));
    if (!storedPin) return;

    localStorage.setItem(keyFor('cashflow_lock_enabled', uid), 'true');
    setLockEnabled(true);
    localStorage.setItem(keyFor('cashflow_unlocked_session', uid), 'false');
    setIsPinLocked(true);
  }, [uid]);

  // Activity listeners + Timeout interval + Visibility change
  useEffect(() => {
    if (!uid || !lockEnabled || isPinLocked) return;

    if (!localStorage.getItem(keyFor('cashflow_last_active_at', uid))) {
      markActivity(true);
    }

    const handleActivity = () => markActivity(false);
    const events = ['pointerdown', 'keydown', 'mousemove', 'touchstart', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));

    const checkTimeout = () => {
      if (!autoLockEnabled || lockTimeoutSeconds <= 0) return;
      const lastActive = Number(localStorage.getItem(keyFor('cashflow_last_active_at', uid)) || 0);
      if (lastActive > 0 && Date.now() - lastActive >= lockTimeoutSeconds * 1000) {
        localStorage.setItem(keyFor('cashflow_unlocked_session', uid), 'false');
        setIsPinLocked(true);
      }
    };

    const intervalId = setInterval(checkTimeout, 1000);

    const handleVisibilityChange = () => {
      if (!autoLockEnabled) return;
      if (document.hidden) {
        if (lockTimeoutSeconds === 0) {
          localStorage.setItem(keyFor('cashflow_unlocked_session', uid), 'false');
          setIsPinLocked(true);
        }
      } else {
        checkTimeout();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleActivity));
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [uid, lockEnabled, isPinLocked, autoLockEnabled, lockTimeoutSeconds, markActivity]);

  const setAppLockEnabled = useCallback(
    (nextVal) => {
      if (!uid) return;
      const enabled = !!nextVal;
      setLockEnabled(enabled);
      localStorage.setItem(keyFor('cashflow_lock_enabled', uid), enabled ? 'true' : 'false');

      if (enabled) {
        localStorage.setItem(keyFor('cashflow_unlocked_session', uid), 'true');
        markActivity(true);
      } else {
        localStorage.setItem(keyFor('cashflow_unlocked_session', uid), 'true');
        setIsPinLocked(false);
      }
    },
    [uid, markActivity]
  );

  const updateLockTimeout = useCallback(
    (seconds) => {
      if (!uid) return DEFAULT_TIMEOUT_SECONDS;
      const clean = Math.max(0, Math.floor(Number(seconds) || 0));
      setLockTimeoutSeconds(clean);
      localStorage.setItem(keyFor('cashflow_lock_timeout', uid), String(clean));
      markActivity(true);
      return clean;
    },
    [uid, markActivity]
  );

  const setAutoLock = useCallback(
    (nextVal) => {
      if (!uid) return;
      const enabled = !!nextVal;
      setAutoLockEnabled(enabled);
      localStorage.setItem(keyFor('cashflow_autolock', uid), enabled ? 'true' : 'false');
      if (enabled) markActivity(true);
    },
    [uid, markActivity]
  );

  const updatePin = useCallback(
    (newPin) => {
      if (!uid) return;
      localStorage.setItem(keyFor('cashflow_pin', uid), newPin);
      localStorage.setItem(keyFor('cashflow_lock_enabled', uid), 'true');
      localStorage.setItem(keyFor('cashflow_unlocked_session', uid), 'true');
      localStorage.removeItem('cashflow_pending_pin_reset');
      markActivity(true);
      setHasPin(true);
      setLockEnabled(true);
      setPendingPinReset(false);
    },
    [uid, markActivity]
  );

  const verifyPin = useCallback(
    (enteredPin) => {
      if (!uid) return false;
      const savedPin = localStorage.getItem(keyFor('cashflow_pin', uid));
      return !!savedPin && enteredPin === savedPin;
    },
    [uid]
  );

  const clearPendingPinReset = useCallback(() => {
    localStorage.removeItem('cashflow_pending_pin_reset');
    setPendingPinReset(false);
  }, []);

  const enableBiometric = useCallback(
    async (displayName) => {
      if (!uid) return false;
      const ok = await registerDeviceBiometric(displayName, uid);
      if (ok) {
        setBiometricEnabled(true);
      }
      return ok;
    },
    [uid]
  );

  const disableBiometric = useCallback(() => {
    if (!uid) return;
    localStorage.removeItem(keyFor('cashflow_biometric_enabled', uid));
    localStorage.removeItem(keyFor('cashflow_biometric_cred_id', uid));
    setBiometricEnabled(false);
  }, [uid]);

  const testBiometric = useCallback(async () => {
    if (!uid) return false;
    return await verifyDeviceBiometric(uid);
  }, [uid]);

  const value = {
    lockEnabled,
    setAppLockEnabled,
    lockTimeoutSeconds,
    updateLockTimeout,
    autoLockEnabled,
    setAutoLock,
    isPinLocked: lockEnabled ? isPinLocked : false,
    pendingPinReset,
    clearPendingPinReset,
    hasPin,
    updatePin,
    verifyPin,
    biometricEnabled,
    biometricSupported,
    enableBiometric,
    disableBiometric,
    testBiometric,
    unlockApp,
    lockNow
  };

  return <LockContext.Provider value={value}>{children}</LockContext.Provider>;
};
