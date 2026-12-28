import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged, User, signInWithPopup, GoogleAuthProvider, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, getDocFromServer, updateDoc } from 'firebase/firestore';
import { checkInvitation, rememberProfile, updateInvitationStatus, handleFirestoreError, OperationType } from '@/lib/db';
import type { TrainerOffer } from '../lib/offers';
import { UserProfile, Invitation, UserRole } from '@/types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: () => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  signUpWithEmail: (email: string, pass: string, name: string, verein: string, wantedOffer?: TrainerOffer | null) => Promise<void>;
  registerUserProfile: (name: string, verein: string, wantedOffer?: TrainerOffer | null) => Promise<void>;
  logout: () => Promise<void>;
  isSuperuser: boolean;
  isAdmin: boolean;
  isVereinsadmin: boolean;
  isCheftrainer: boolean;
  isStandardAbo: boolean;
  isGuest: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Legt das eigene Profil an. Lehnt die Datenbank die eingeladene Rolle ab (z. B. bei einer alten Einladung),
 * wird es eine normale Neuanmeldung, die der Superuser freischaltet.
 */
async function createOwnProfile(profile: UserProfile): Promise<UserProfile> {
  const ref = doc(db, 'users', profile.uid);
  try {
    await setDoc(ref, profile);
    return profile;
  } catch (err: any) {
    if (err?.code !== 'permission-denied' || profile.role === 'neuanmeldung') throw err;
    const { uid, email, displayName, createdAt, lastLogin, verein } = profile;
    const pending: UserProfile = { uid, email, displayName, createdAt, lastLogin, verein, role: 'neuanmeldung' };
    await setDoc(ref, pending);
    return pending;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const lastLoginUpdated = useRef<string | null>(null);

  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. ");
        }
      }
    }
    testConnection();

    let unsubProfile: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (firebaseUser) {
        const isGuestEmail = firebaseUser.email === 'gast@coachcanvas.de';

        if (lastLoginUpdated.current !== firebaseUser.uid && !isGuestEmail) {
          lastLoginUpdated.current = firebaseUser.uid;
          updateDoc(doc(db, 'users', firebaseUser.uid), {
            lastLogin: Date.now()
          }).catch((err) => {
            console.error("Error updating lastLogin for user:", err);
          });
        }

        // Subscribe to user profile
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        unsubProfile = onSnapshot(userDocRef, async (docSnap) => {
          try {
            if (docSnap.exists()) {
              let profileData = docSnap.data() as UserProfile;
              if (isGuestEmail) {
                profileData = {
                  ...profileData,
                  role: 'trainer',
                  displayName: 'Gast-Trainer',
                  canSeeAllExercises: true,
                  canSeeAllSessions: true
                };
              }
              rememberProfile(firebaseUser.uid, profileData);
              setProfile(profileData);
            } else {
              // Set profile to null to indicate they must register/complete registration
              setProfile(null);
            }
          } catch (err) {
            console.error("Error handling user profile snapshot:", err);
          } finally {
            setLoading(false);
          }
        }, (error) => {
          console.error("User profile subscription error:", error);
          setLoading(false);
        });
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
      if (unsubProfile) {
        unsubProfile();
      }
    };
  }, []);

  const signIn = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const signInWithEmail = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const signUpWithEmail = async (email: string, pass: string, name: string, verein: string, wantedOffer?: TrainerOffer | null) => {
    const { user: newUser } = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(newUser, { displayName: name });

    const isSuperuserEmail = email === '24lennardb@gmail.com';
    const isGuestEmail = email === 'gast@coachcanvas.de';
    
    const invitation = await checkInvitation(email);

    const assignedRole: UserRole = isSuperuserEmail
      ? 'superuser'
      : isGuestEmail
        ? 'trainer'
        : (invitation?.role || 'neuanmeldung');

    const newProfile: UserProfile = {
      uid: newUser.uid,
      email: email,
      displayName: name,
      role: assignedRole,
      createdAt: Date.now(),
      lastLogin: Date.now(),
      visibleTrainers: [],
      canSeeAllExercises: isGuestEmail ? true : false,
      canSeeAllSessions: isGuestEmail ? true : false,
      verein: verein,
      ...(invitation?.clubId ? { clubId: invitation.clubId } : {}),
      ...(wantedOffer ? { planRequest: wantedOffer } : {}),
    };

    try {
      const saved = await createOwnProfile(newProfile);
      setProfile(saved);

      if (invitation && saved.role === invitation.role) {
        await updateInvitationStatus(invitation.id, 'accepted');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${newUser.uid}`);
    }
  };

  const registerUserProfile = async (name: string, verein: string, wantedOffer?: TrainerOffer | null) => {
    if (!auth.currentUser) throw new Error("Kein angemeldeter Benutzer gefunden.");
    const isSuperuserEmail = auth.currentUser.email === '24lennardb@gmail.com';
    const isGuestEmail = auth.currentUser.email === 'gast@coachcanvas.de';
    
    const invitation = await checkInvitation(auth.currentUser.email || '');

    const assignedRole: UserRole = isSuperuserEmail
      ? 'superuser'
      : isGuestEmail
        ? 'trainer'
        : (invitation?.role || 'neuanmeldung');

    const newProfile: UserProfile = {
      uid: auth.currentUser.uid,
      email: auth.currentUser.email || '',
      displayName: name,
      role: assignedRole,
      createdAt: Date.now(),
      lastLogin: Date.now(),
      visibleTrainers: [],
      canSeeAllExercises: isGuestEmail ? true : false,
      canSeeAllSessions: isGuestEmail ? true : false,
      verein: verein,
      ...(invitation?.clubId ? { clubId: invitation.clubId } : {}),
      ...(wantedOffer ? { planRequest: wantedOffer } : {}),
    };

    try {
      const saved = await createOwnProfile(newProfile);
      setProfile(saved);

      if (invitation && saved.role === invitation.role) {
        await updateInvitationStatus(invitation.id, 'accepted');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${auth.currentUser.uid}`);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const isSuperuser = profile?.role === 'superuser' || user?.email === '24lennardb@gmail.com';
  const isVereinsadmin = profile?.role === 'vereinsadmin';
  const isAdmin = isSuperuser || profile?.role === 'admin' || isVereinsadmin;
  const isCheftrainer = profile?.role === 'cheftrainer';
  const isStandardAbo = profile?.role === 'standard_abo' && !profile.plan;
  const isGuest = user?.email === 'gast@coachcanvas.de';

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, signInWithEmail, signUpWithEmail, registerUserProfile, logout, isSuperuser, isAdmin, isVereinsadmin, isCheftrainer, isStandardAbo, isGuest }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
