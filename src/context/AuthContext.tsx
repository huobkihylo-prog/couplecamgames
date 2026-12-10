import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getRedirectResult,
  linkWithCredential,
  linkWithPopup,
  linkWithRedirect,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, ensureAnonymousAuth, googleProvider } from '../firebase';
import {
  loadPersistedWallet,
  savePersistedWallet,
} from '../game/coinsEngine';
import {
  POOL_SELECTED_CUE_STORAGE_KEY,
  type PoolCueId,
} from '../game/poolCues';
import { loadScoreboardStore } from '../game/scoreboard';
import {
  getKitchenProgression,
  KITCHEN_PROGRESSION_EVENT,
  KITCHEN_PROGRESSION_STORAGE_KEY,
} from '../games/kitchen/kitchenProgression';
import {
  getCompletedOneBodyMaps,
  ONEBODY_PROGRESSION_EVENT,
  saveCompletedOneBodyMaps,
} from '../games/onebody/oneBodyProgression';
import { loadGearPrefs, saveGearPrefs } from '../utils/gearPrefs';
import {
  loadPersistedPlayerName,
  savePersistedDiceSkin,
  savePersistedPlayerName,
} from '../utils/roomSessionStorage';
import {
  getOrCreateStablePlayerId,
  saveTitritSessionPatch,
} from '../utils/sessionPersistence';
import { extractRoomCodeFromSearch } from '../utils/clipboard';
import {
  CLOUD_PROFILE_SYNC_EVENT,
  consumePendingInviteRoomCode,
  DEFAULT_UNLOCKED_CUES,
  extractFirebaseAuthErrorCode,
  extractStatsFromScoreboard,
  loadPersistedProfileStats,
  mapFirebaseAuthErrorToKey,
  mergeCloudAndLocalProfile,
  mergeProfileStats,
  sanitizeDisplayName,
  sanitizePoolCueId,
  savePendingInviteRoomCode,
  savePersistedProfileStats,
  shouldFallbackToRedirectAuth,
  stripUndefinedDeep,
  type AuthErrorI18nKey,
  type AuthProviderKind,
  type LocalProfileSnapshot,
  type UserCloudProfile,
  type UserProfileStats,
} from '../utils/userProfileSync';

export interface AuthActionResult {
  ok: boolean;
  errorKey?: AuthErrorI18nKey;
  redirecting?: boolean;
}

export interface AuthContextValue {
  user: User | null;
  profile: UserCloudProfile | null;
  authReady: boolean;
  isSignedIn: boolean;
  isGuest: boolean;
  provider: AuthProviderKind;
  authBusy: boolean;
  syncingCloud: boolean;
  guestLocalId: string;
  pendingInviteCode: string;
  authModalOpen: boolean;
  profileModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithEmail: (
    displayName: string,
    email: string,
    password: string,
  ) => Promise<AuthActionResult>;
  resetPassword: (email: string) => Promise<AuthActionResult>;
  continueAsGuest: () => void;
  updateProfileDisplayName: (newName: string) => Promise<AuthActionResult>;
  syncLocalProgressToCloud: (override?: Partial<LocalProfileSnapshot>) => void;
  signOutAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function detectAuthProvider(user: User | null): AuthProviderKind {
  if (!user || user.isAnonymous) return 'anonymous';
  const ids = user.providerData?.map((p) => p.providerId) ?? [];
  if (ids.includes('google.com')) return 'google';
  if (ids.includes('password')) return 'password';
  return 'google';
}

function readLocalSnapshot(override?: Partial<LocalProfileSnapshot>): LocalProfileSnapshot {
  const wallet = loadPersistedWallet();
  const gear = loadGearPrefs();
  const kitchenProgression = getKitchenProgression();
  const onebodyCompletedMaps = getCompletedOneBodyMaps();
  const scoreboardStats = extractStatsFromScoreboard(loadScoreboardStore(), 'seat-0');
  const persistedStats = loadPersistedProfileStats();
  const stats: UserProfileStats = mergeProfileStats(persistedStats, scoreboardStats);

  let selectedCue: PoolCueId = 'classic_mahogany';
  if (typeof window !== 'undefined') {
    try {
      selectedCue = sanitizePoolCueId(
        window.localStorage.getItem(POOL_SELECTED_CUE_STORAGE_KEY),
      );
    } catch {
      selectedCue = 'classic_mahogany';
    }
  }

  return {
    displayName: override?.displayName ?? loadPersistedPlayerName(),
    avatar: override?.avatar ?? gear.diceSkin,
    chefGender: override?.chefGender ?? gear.kitchenChefGender,
    coins: override?.coins ?? wallet.coins,
    kitchenProgression: override?.kitchenProgression ?? kitchenProgression,
    onebodyCompletedMaps: override?.onebodyCompletedMaps ?? onebodyCompletedMaps,
    unlockedCues: override?.unlockedCues ?? [...DEFAULT_UNLOCKED_CUES],
    selectedCue: override?.selectedCue ?? selectedCue,
    stats: override?.stats ?? stats,
  };
}

function applyMergedProfileToLocalStorage(merged: UserCloudProfile): void {
  const currentWallet = loadPersistedWallet();
  if (merged.coins !== currentWallet.coins) {
    savePersistedWallet({
      ...currentWallet,
      coins: merged.coins,
    });
  }

  savePersistedPlayerName(merged.displayName);
  savePersistedDiceSkin(merged.avatar);
  saveGearPrefs({
    diceSkin: merged.avatar,
    kitchenChefGender: merged.chefGender,
  });
  saveTitritSessionPatch({
    playerName: merged.displayName,
    avatar: merged.avatar,
    chefGender: merged.chefGender,
  });

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        KITCHEN_PROGRESSION_STORAGE_KEY,
        JSON.stringify(merged.kitchenProgression),
      );
      window.dispatchEvent(
        new CustomEvent(KITCHEN_PROGRESSION_EVENT, {
          detail: merged.kitchenProgression,
        }),
      );
    } catch {
      // Ignore restricted storage
    }
    try {
      window.localStorage.setItem(POOL_SELECTED_CUE_STORAGE_KEY, merged.selectedCue);
    } catch {
      // Ignore restricted storage
    }
  }

  saveCompletedOneBodyMaps(merged.unlockedMaps.onebody);
  savePersistedProfileStats(merged.stats);

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent(CLOUD_PROFILE_SYNC_EVENT, { detail: merged }),
      );
    } catch {
      // Ignore dispatch errors
    }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [profile, setProfile] = useState<UserCloudProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [syncingCloud, setSyncingCloud] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [pendingInviteCode] = useState<string>(() => consumePendingInviteRoomCode());

  const guestLocalIdRef = useRef<string>(getOrCreateStablePlayerId());
  const profileRef = useRef<UserCloudProfile | null>(null);
  profileRef.current = profile;
  const userRef = useRef<User | null>(user);
  userRef.current = user;
  const debounceTimerRef = useRef<number | null>(null);
  const lastSerializedSyncRef = useRef<string>('');

  const hydrateAndSyncUser = useCallback(
    async (fbUser: User, explicitDisplayName?: string): Promise<UserCloudProfile | null> => {
      if (!fbUser || fbUser.isAnonymous) {
        setProfile(null);
        return null;
      }

      setSyncingCloud(true);
      const userDocRef = doc(db, 'users', fbUser.uid);
      const provider = detectAuthProvider(fbUser);
      const local = readLocalSnapshot(
        explicitDisplayName ? { displayName: explicitDisplayName } : undefined,
      );

      let cloudData: Partial<UserCloudProfile> | null = null;
      try {
        const snap = await getDoc(userDocRef);
        if (snap.exists()) {
          cloudData = snap.data() as Partial<UserCloudProfile>;
        }
      } catch (err) {
        console.warn('[TITRITGames Auth] Cloud profile read fallback to local snapshot:', err);
      }

      const merged = mergeCloudAndLocalProfile({
        uid: fbUser.uid,
        authDisplayName: explicitDisplayName ?? fbUser.displayName,
        authEmail: fbUser.email,
        authPhotoURL: fbUser.photoURL,
        provider,
        cloud: cloudData,
        local,
      });

      setProfile(merged);
      profileRef.current = merged;
      applyMergedProfileToLocalStorage(merged);

      try {
        const sanitized = stripUndefinedDeep(merged);
        await setDoc(userDocRef, sanitized, { merge: true });
        lastSerializedSyncRef.current = JSON.stringify({
          displayName: sanitized.displayName,
          avatar: sanitized.avatar,
          chefGender: sanitized.chefGender,
          coins: sanitized.coins,
          unlockedMaps: sanitized.unlockedMaps,
          kitchenProgression: sanitized.kitchenProgression,
          selectedCue: sanitized.selectedCue,
          stats: sanitized.stats,
        });
      } catch (err) {
        console.warn('[TITRITGames Auth] Cloud profile save warning:', err);
      } finally {
        setSyncingCloud(false);
      }

      return merged;
    },
    [],
  );

  // Resolve any returning Google redirect auth & subscribe to auth state without EVER kicking active rooms
  useEffect(() => {
    let active = true;

    void getRedirectResult(auth).catch((err) => {
      console.warn('[TITRITGames Auth] Redirect result skipped:', extractFirebaseAuthErrorCode(err));
    });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (!active) return;
      setUser(fbUser);
      userRef.current = fbUser;
      setAuthReady(true);

      if (fbUser && !fbUser.isAnonymous) {
        void hydrateAndSyncUser(fbUser);
      } else {
        setProfile(null);
        profileRef.current = null;
      }
    });

    return () => {
      active = false;
      unsub();
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [hydrateAndSyncUser]);

  // Debounced cloud sync whenever local progression/wallet/profile fields change (quota-efficient >= 1.5s)
  const syncLocalProgressToCloud = useCallback((override?: Partial<LocalProfileSnapshot>) => {
    const fbUser = userRef.current;
    if (!fbUser || fbUser.isAnonymous) return;

    const runSync = async () => {
      const activeUser = userRef.current;
      if (!activeUser || activeUser.isAnonymous) return;
      const local = readLocalSnapshot(override);
      const merged = mergeCloudAndLocalProfile({
        uid: activeUser.uid,
        authDisplayName: activeUser.displayName,
        authEmail: activeUser.email,
        authPhotoURL: activeUser.photoURL,
        provider: detectAuthProvider(activeUser),
        cloud: profileRef.current
          ? {
              ...profileRef.current,
              // Allow local overrides to reflect latest edits cleanly
              displayName: override?.displayName ?? local.displayName ?? profileRef.current.displayName,
              avatar: override?.avatar ?? local.avatar,
              chefGender: override?.chefGender ?? local.chefGender,
              coins: override?.coins ?? local.coins,
              selectedCue: override?.selectedCue ?? local.selectedCue,
            }
          : null,
        local,
      });

      const signature = JSON.stringify({
        displayName: merged.displayName,
        avatar: merged.avatar,
        chefGender: merged.chefGender,
        coins: merged.coins,
        unlockedMaps: merged.unlockedMaps,
        kitchenProgression: merged.kitchenProgression,
        selectedCue: merged.selectedCue,
        stats: merged.stats,
      });

      if (signature === lastSerializedSyncRef.current) return;

      setProfile(merged);
      profileRef.current = merged;

      try {
        await setDoc(doc(db, 'users', activeUser.uid), stripUndefinedDeep(merged), {
          merge: true,
        });
        lastSerializedSyncRef.current = signature;
      } catch (err) {
        console.warn('[TITRITGames Auth] Debounced cloud sync warning:', err);
      }
    };

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void runSync();
    }, 1500);
  }, []);

  // Automatically sync when Kitchen or La Galère map progression updates in localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onProgressionUpdated = () => {
      syncLocalProgressToCloud();
    };
    window.addEventListener(KITCHEN_PROGRESSION_EVENT, onProgressionUpdated);
    window.addEventListener(ONEBODY_PROGRESSION_EVENT, onProgressionUpdated);
    return () => {
      window.removeEventListener(KITCHEN_PROGRESSION_EVENT, onProgressionUpdated);
      window.removeEventListener(ONEBODY_PROGRESSION_EVENT, onProgressionUpdated);
    };
  }, [syncLocalProgressToCloud]);

  const preserveInviteBeforeRedirect = () => {
    if (typeof window === 'undefined') return;
    const roomFromUrl = extractRoomCodeFromSearch(window.location.search);
    if (roomFromUrl) {
      savePendingInviteRoomCode(roomFromUrl);
    }
  };

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    setAuthBusy(true);
    try {
      const current = auth.currentUser;
      let signedUser: User;
      if (current && current.isAnonymous) {
        try {
          const linked = await linkWithPopup(current, googleProvider);
          signedUser = linked.user;
        } catch (linkErr) {
          const linkCode = extractFirebaseAuthErrorCode(linkErr);
          if (
            linkCode === 'auth/credential-already-in-use' ||
            linkCode === 'auth/email-already-in-use' ||
            linkCode === 'auth/account-exists-with-different-credential'
          ) {
            const signed = await signInWithPopup(auth, googleProvider);
            signedUser = signed.user;
          } else if (shouldFallbackToRedirectAuth(linkErr)) {
            preserveInviteBeforeRedirect();
            await linkWithRedirect(current, googleProvider);
            return { ok: true, redirecting: true };
          } else {
            throw linkErr;
          }
        }
      } else {
        try {
          const result = await signInWithPopup(auth, googleProvider);
          signedUser = result.user;
        } catch (popupErr) {
          if (shouldFallbackToRedirectAuth(popupErr)) {
            preserveInviteBeforeRedirect();
            await signInWithRedirect(auth, googleProvider);
            return { ok: true, redirecting: true };
          }
          throw popupErr;
        }
      }

      await hydrateAndSyncUser(signedUser);
      setAuthModalOpen(false);
      return { ok: true };
    } catch (err) {
      return { ok: false, errorKey: mapFirebaseAuthErrorToKey(err) };
    } finally {
      setAuthBusy(false);
    }
  }, [hydrateAndSyncUser]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      setAuthBusy(true);
      try {
        const result = await signInWithEmailAndPassword(auth, email.trim(), password);
        await hydrateAndSyncUser(result.user);
        setAuthModalOpen(false);
        return { ok: true };
      } catch (err) {
        return { ok: false, errorKey: mapFirebaseAuthErrorToKey(err) };
      } finally {
        setAuthBusy(false);
      }
    },
    [hydrateAndSyncUser],
  );

  const signUpWithEmail = useCallback(
    async (
      displayName: string,
      email: string,
      password: string,
    ): Promise<AuthActionResult> => {
      const cleanName = sanitizeDisplayName(displayName);
      setAuthBusy(true);
      try {
        const current = auth.currentUser;
        let createdUser: User;
        if (current && current.isAnonymous) {
          try {
            const cred = EmailAuthProvider.credential(email.trim(), password);
            const linked = await linkWithCredential(current, cred);
            createdUser = linked.user;
          } catch (linkErr) {
            const linkCode = extractFirebaseAuthErrorCode(linkErr);
            if (linkCode === 'auth/provider-already-linked') {
              const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
              createdUser = res.user;
            } else {
              throw linkErr;
            }
          }
        } else {
          const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
          createdUser = res.user;
        }

        try {
          await updateProfile(createdUser, { displayName: cleanName });
        } catch {
          // Non-fatal if auth display name update fails; Firestore profile stores it
        }

        await hydrateAndSyncUser(createdUser, cleanName);
        setAuthModalOpen(false);
        return { ok: true };
      } catch (err) {
        return { ok: false, errorKey: mapFirebaseAuthErrorToKey(err) };
      } finally {
        setAuthBusy(false);
      }
    },
    [hydrateAndSyncUser],
  );

  const resetPassword = useCallback(async (email: string): Promise<AuthActionResult> => {
    setAuthBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { ok: true };
    } catch (err) {
      return { ok: false, errorKey: mapFirebaseAuthErrorToKey(err) };
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const continueAsGuest = useCallback(() => {
    setAuthModalOpen(false);
    void ensureAnonymousAuth();
  }, []);

  const updateProfileDisplayName = useCallback(
    async (newName: string): Promise<AuthActionResult> => {
      const clean = sanitizeDisplayName(newName);
      savePersistedPlayerName(clean);
      saveTitritSessionPatch({ playerName: clean });

      const activeUser = userRef.current;
      if (activeUser && !activeUser.isAnonymous) {
        setAuthBusy(true);
        try {
          await updateProfile(activeUser, { displayName: clean }).catch(() => {});
          const nextProfile: UserCloudProfile = profileRef.current
            ? { ...profileRef.current, displayName: clean, updatedAt: Date.now() }
            : mergeCloudAndLocalProfile({
                uid: activeUser.uid,
                authDisplayName: clean,
                authEmail: activeUser.email,
                authPhotoURL: activeUser.photoURL,
                provider: detectAuthProvider(activeUser),
                cloud: null,
                local: readLocalSnapshot({ displayName: clean }),
              });
          setProfile(nextProfile);
          profileRef.current = nextProfile;
          applyMergedProfileToLocalStorage(nextProfile);
          await setDoc(doc(db, 'users', activeUser.uid), stripUndefinedDeep(nextProfile), {
            merge: true,
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, errorKey: mapFirebaseAuthErrorToKey(err) };
        } finally {
          setAuthBusy(false);
        }
      }

      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(
            new CustomEvent(CLOUD_PROFILE_SYNC_EVENT, {
              detail: { displayName: clean },
            }),
          );
        } catch {
          // Ignore
        }
      }
      return { ok: true };
    },
    [],
  );

  const signOutAccount = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setUser(null);
      userRef.current = null;
      setProfile(null);
      profileRef.current = null;
      lastSerializedSyncRef.current = '';
      setProfileModalOpen(false);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const provider = detectAuthProvider(user);
  const isSignedIn = Boolean(user && !user.isAnonymous);
  const isGuest = !isSignedIn;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      authReady,
      isSignedIn,
      isGuest,
      provider,
      authBusy,
      syncingCloud,
      guestLocalId: guestLocalIdRef.current,
      pendingInviteCode,
      authModalOpen,
      profileModalOpen,
      openAuthModal: () => setAuthModalOpen(true),
      closeAuthModal: () => setAuthModalOpen(false),
      openProfileModal: () => setProfileModalOpen(true),
      closeProfileModal: () => setProfileModalOpen(false),
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      continueAsGuest,
      updateProfileDisplayName,
      syncLocalProgressToCloud,
      signOutAccount,
    }),
    [
      user,
      profile,
      authReady,
      isSignedIn,
      isGuest,
      provider,
      authBusy,
      syncingCloud,
      pendingInviteCode,
      authModalOpen,
      profileModalOpen,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      continueAsGuest,
      updateProfileDisplayName,
      syncLocalProgressToCloud,
      signOutAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
