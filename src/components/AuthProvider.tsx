import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged, User, signInWithPopup, GoogleAuthProvider, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, getDocFromServer } from 'firebase/firestore';
import { checkInvitation, updateInvitationStatus } from '@/lib/db';
import { UserProfile, Invitation } from '@/types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: () => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  signUpWithEmail: (email: string, pass: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  isSuperuser: boolean;
  isAdmin: boolean;
  isGuest: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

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

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      
      if (firebaseUser) {
        const isSuperuserEmail = firebaseUser.email === '24lennardb@gmail.com';
        const isGuestEmail = firebaseUser.email === 'gast@coachcanvas.de';

        // Subscribe to user profile
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        const unsubProfile = onSnapshot(userDocRef, async (docSnap) => {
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
            setProfile(profileData);
          } else {
            // Check for invitation
            const invitation = await checkInvitation(firebaseUser.email || '');

            if (!invitation && !isSuperuserEmail && !isGuestEmail) {
              // No invitation and not superuser and not guest -> sign out and throw error
              await signOut(auth);
              setLoading(false);
              return;
            }

            // Create initial profile if it doesn't exist
            const newProfile: UserProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: isGuestEmail ? 'Gast-Trainer' : (firebaseUser.displayName || ''),
              role: isSuperuserEmail ? 'superuser' : (isGuestEmail ? 'trainer' : (invitation?.role || 'trainer')),
              createdAt: Date.now(),
              visibleTrainers: [],
              canSeeAllExercises: isGuestEmail ? true : undefined,
              canSeeAllSessions: isGuestEmail ? true : undefined,
            };
            await setDoc(userDocRef, newProfile);
            setProfile(newProfile);

            if (invitation) {
              await updateInvitationStatus(invitation.id, 'accepted');
            }
          }
          setLoading(false);
        });
        return () => unsubProfile();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signIn = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const signInWithEmail = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const signUpWithEmail = async (email: string, pass: string, name: string) => {
    const { user: newUser } = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(newUser, { displayName: name });
  };

  const logout = async () => {
    await signOut(auth);
  };

  const isSuperuser = profile?.role === 'superuser' || user?.email === '24lennardb@gmail.com';
  const isAdmin = isSuperuser || profile?.role === 'admin';
  const isGuest = user?.email === 'gast@coachcanvas.de';

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, signInWithEmail, signUpWithEmail, logout, isSuperuser, isAdmin, isGuest }}>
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
