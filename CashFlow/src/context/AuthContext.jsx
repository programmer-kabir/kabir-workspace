import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail
} from 'firebase/auth';
import { auth, db } from '../firebase/config';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

const readInitialAuth = () => {
  try {
    const raw =
      localStorage.getItem('cashflow_cached_auth_user') ||
      localStorage.getItem('cashflow_user_session');
    if (!raw) return { user: null, profile: null, hasCached: false };
    const parsed = JSON.parse(raw);
    if (!parsed?.uid) return { user: null, profile: null, hasCached: false };
    const profileRaw = localStorage.getItem(`cashflow_cached_profile_${parsed.uid}`);
    const profile = profileRaw
      ? JSON.parse(profileRaw)
      : {
          displayName: parsed.displayName || 'CashFlow User',
          email: parsed.email || '',
          phone: parsed.phone || '',
          initialBalance: 0,
          currency: '৳',
          theme: 'dark'
        };
    return { user: parsed, profile, hasCached: true };
  } catch (e) {
    return { user: null, profile: null, hasCached: false };
  }
};

const mapAuthError = (err) => {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'সঠিক ইমেইল অ্যাড্রেস লিখুন।';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।';
    case 'auth/email-already-in-use':
      return 'এই ইমেইল দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট তৈরি করা আছে। অনুগ্রহ করে লগইন করুন।';
    case 'auth/weak-password':
      return 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
    case 'auth/too-many-requests':
      return 'অনেকবার ভুল চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
    case 'auth/network-request-failed':
      return 'ইন্টারনেট সংযোগ নেই। অনুগ্রহ করে নেটওয়ার্ক চেক করুন।';
    case 'auth/operation-not-allowed':
      return 'Firebase Console-এ এই সাইন-ইন মেথডটি এখনো চালু করা হয়নি।';
    default:
      return err?.message || 'অথেনটিকেশন সম্পন্ন করা যায়নি।';
  }
};

export const AuthProvider = ({ children }) => {
  const initialAuth = readInitialAuth();
  const [currentUser, setCurrentUser] = useState(initialAuth.user);
  const [userProfile, setUserProfile] = useState(initialAuth.profile);
  const [loading, setLoading] = useState(!initialAuth.hasCached);

  const markPasswordVerifiedUnlock = () => {
    localStorage.setItem('cashflow_password_verified_unlock', 'true');
    if (localStorage.getItem('cashflow_forgot_pin_flow') === 'true') {
      localStorage.setItem('cashflow_pending_pin_reset', 'true');
      localStorage.removeItem('cashflow_forgot_pin_flow');
    }
  };

  const login = async (email, password) => {
    const cleanEmail = (email || '').trim();
    if (!cleanEmail || !password) {
      throw new Error('অনুগ্রহ করে ইমেইল ও পাসওয়ার্ড লিখুন।');
    }

    markPasswordVerifiedUnlock();
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      return cred.user;
    } catch (err) {
      localStorage.removeItem('cashflow_password_verified_unlock');
      localStorage.removeItem('cashflow_pending_pin_reset');
      throw new Error(mapAuthError(err));
    }
  };

  const signup = async ({ name, email, phone = '', password }) => {
    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').trim();
    const cleanPhone = (phone || '').trim();

    if (!cleanName || !cleanEmail || !password) {
      throw new Error('অনুগ্রহ করে নাম, ইমেইল ও পাসওয়ার্ড পূরণ করুন।');
    }

    localStorage.setItem('cashflow_new_signup_flag', 'true');
    markPasswordVerifiedUnlock();

    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });

      const initialProfile = {
        displayName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        initialBalance: 0,
        currency: '৳',
        timezone: 'Asia/Dhaka',
        theme: localStorage.getItem('cashflow_theme_global') || 'dark',
        createdAt: new Date().toISOString()
      };

      try {
        await setDoc(doc(db, 'users', cred.user.uid), initialProfile, { merge: true });
        localStorage.setItem(
          `cashflow_cached_profile_${cred.user.uid}`,
          JSON.stringify(initialProfile)
        );
      } catch (e) {
        console.warn('Initial profile write deferred:', e);
      }

      setUserProfile(initialProfile);
      return cred.user;
    } catch (err) {
      localStorage.removeItem('cashflow_new_signup_flag');
      localStorage.removeItem('cashflow_password_verified_unlock');
      throw new Error(mapAuthError(err));
    }
  };

  const resetPassword = async (email) => {
    const cleanEmail = (email || '').trim();
    if (!cleanEmail) {
      throw new Error('পাসওয়ার্ড রিসেট করতে আপনার ইমেইল লিখুন।');
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const updateUserProfile = useCallback(
    async (updates) => {
      if (!currentUser?.uid) return;
      const merged = { ...(userProfile || {}), ...updates };
      setUserProfile(merged);
      try {
        localStorage.setItem(`cashflow_cached_profile_${currentUser.uid}`, JSON.stringify(merged));
      } catch (e) {}

      try {
        if (updates.displayName && auth.currentUser) {
          await updateProfile(auth.currentUser, { displayName: updates.displayName });
        }
        await setDoc(doc(db, 'users', currentUser.uid), updates, { merge: true });
      } catch (e) {
        console.warn('Firestore profile update:', e);
      }
    },
    [currentUser?.uid, userProfile]
  );

  const logout = async () => {
    const prevUid = currentUser?.uid;
    localStorage.removeItem('cashflow_user_session');
    localStorage.removeItem('cashflow_cached_auth_user');
    localStorage.removeItem('cashflow_password_verified_unlock');
    localStorage.removeItem('cashflow_pending_pin_reset');
    if (prevUid) {
      localStorage.removeItem(`cashflow_cached_profile_${prevUid}`);
    }
    setCurrentUser(null);
    setUserProfile(null);
    try {
      await signOut(auth);
    } catch (e) {
      // Ignored
    }
  };

  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      setLoading(false);
    }, 2500);

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      clearTimeout(fallbackTimer);

      if (user) {
        setCurrentUser(user);
        try {
          localStorage.setItem(
            'cashflow_cached_auth_user',
            JSON.stringify({
              uid: user.uid,
              displayName: user.displayName || user.email?.split('@')[0] || 'CashFlow User',
              email: user.email || '',
              phone: user.phoneNumber || ''
            })
          );
        } catch (e) {}

        let cachedProfile = null;
        try {
          const rawProf = localStorage.getItem(`cashflow_cached_profile_${user.uid}`);
          if (rawProf) cachedProfile = JSON.parse(rawProf);
        } catch (e) {}

        const fallbackProfile = cachedProfile || {
          displayName: user.displayName || user.email?.split('@')[0] || 'CashFlow User',
          email: user.email || '',
          phone: user.phoneNumber || '',
          initialBalance: 0,
          currency: '৳',
          theme: localStorage.getItem('cashflow_theme_global') || 'dark'
        };
        setUserProfile(fallbackProfile);
        setLoading(false);

        (async () => {
          try {
            const userDocRef = doc(db, 'users', user.uid);
            const snap = await getDoc(userDocRef);
            if (snap.exists()) {
              const data = snap.data();
              setUserProfile((prev) => ({ ...(prev || {}), ...data }));
              try {
                localStorage.setItem(`cashflow_cached_profile_${user.uid}`, JSON.stringify(data));
              } catch (e) {}
            } else {
              const initialData = {
                displayName: user.displayName || user.email?.split('@')[0] || 'CashFlow User',
                email: user.email || '',
                phone: user.phoneNumber || '',
                initialBalance: 0,
                currency: '৳',
                timezone: 'Asia/Dhaka',
                theme: localStorage.getItem('cashflow_theme_global') || 'dark',
                createdAt: new Date().toISOString()
              };
              await setDoc(userDocRef, initialData, { merge: true });
              setUserProfile(initialData);
              try {
                localStorage.setItem(
                  `cashflow_cached_profile_${user.uid}`,
                  JSON.stringify(initialData)
                );
              } catch (e) {}
            }
          } catch (e) {
            console.warn('Could not fetch user profile from Firestore:', e);
          }
        })();
      } else {
        localStorage.removeItem('cashflow_cached_auth_user');
        localStorage.removeItem('cashflow_user_session');
        setCurrentUser(null);
        setUserProfile(null);
        setLoading(false);
      }
    });

    return () => {
      clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, []);

  const value = {
    currentUser,
    userProfile,
    setUserProfile,
    updateUserProfile,
    login,
    signup,
    resetPassword,
    logout,
    loading
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
