import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, getDocs, updateDoc, getDoc, where, setDoc } from 'firebase/firestore';
import { db, auth } from './firebase';
import { Exercise, TrainingSession, Team, UserProfile, Invitation, PeriodizationPlan, ExerciseRating } from '../types';
import { initializeApp as initializeTempApp, deleteApp as deleteTempApp } from 'firebase/app';
import { getAuth as getTempAuth, createUserWithEmailAndPassword as createTempUser, signOut as tempSignOut } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

const COLLECTION_NAME = 'exercises';
const SESSIONS_COLLECTION = 'sessions';
const TEAMS_COLLECTION = 'teams';
const PLANS_COLLECTION = 'periodization_plans';

const checkGuestRestricted = () => {
  // Guest write operations are now allowed
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export const getSessionByIdAsync = async (id: string): Promise<TrainingSession | null> => {
  try {
    const docSnap = await getDoc(doc(db, SESSIONS_COLLECTION, id));
    if (docSnap.exists()) {
      const data = docSnap.data();
      let exerciseIds = data.exerciseIds || [];
      if (typeof exerciseIds === 'string') {
        try {
          const parsed = JSON.parse(exerciseIds);
          exerciseIds = typeof parsed === 'string' ? JSON.parse(parsed) : parsed;
        } catch (e) { exerciseIds = []; }
      }
      return { id: docSnap.id, ...data, exerciseIds: Array.isArray(exerciseIds) ? exerciseIds : [] } as TrainingSession;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${SESSIONS_COLLECTION}/${id}`);
    return null;
  }
};

export const getExercisesByIdsAsync = async (ids: string[]): Promise<Exercise[]> => {
  if (!ids.length) return [];
  try {
    // Firestore where in is limited to 10 items, but we'll assume it's small or handle if needed
    // For now let's just use documentId query
    const exercises: Exercise[] = [];
    
    // We can't use documentId in where for more than 10, so let's just fetch individual docs
    // Or if they are many, we might need chunks. Typically sessions have < 10 exercises.
    const promises = ids.map(id => getDoc(doc(db, COLLECTION_NAME, id)));
    const snaps = await Promise.all(promises);
    
    snaps.forEach(snap => {
      if (snap.exists()) {
        const data = snap.data();
        exercises.push({ 
          id: snap.id, 
          ...data,
          goal: Array.isArray(data.goal) ? data.goal : (data.goal ? [data.goal] : []),
          principle: Array.isArray(data.principle) ? data.principle : (data.principle ? [data.principle] : []),
        } as Exercise);
      }
    });
    return exercises;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
    return [];
  }
};

export const getExerciseByIdAsync = async (id: string): Promise<Exercise | null> => {
  try {
    const docSnap = await getDoc(doc(db, COLLECTION_NAME, id));
    if (docSnap.exists()) {
      const data = docSnap.data();
      return { 
        id: docSnap.id, 
        ...data,
        goal: Array.isArray(data.goal) ? data.goal : (data.goal ? [data.goal] : []),
        principle: Array.isArray(data.principle) ? data.principle : (data.principle ? [data.principle] : []),
      } as Exercise;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${COLLECTION_NAME}/${id}`);
    return null;
  }
};

export const getUserProfilesByIdsAsync = async (uids: string[]): Promise<UserProfile[]> => {
  if (!uids.length) return [];
  try {
    const profiles: UserProfile[] = [];
    const promises = uids.map(uid => getDoc(doc(db, 'users', uid)));
    const snaps = await Promise.all(promises);
    
    snaps.forEach(snap => {
      if (snap.exists()) {
        profiles.push({ uid: snap.id, ...snap.data() } as UserProfile);
      }
    });
    return profiles;
  } catch (error) {
    console.error("Error fetching user profiles:", error);
    return [];
  }
};

// Firestore Error Handling
interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const subscribeToTeams = (callback: (teams: Team[]) => void) => {
  try {
    const q = query(collection(db, TEAMS_COLLECTION), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
      const teams: Team[] = [];
      snapshot.forEach((doc) => {
        teams.push({ id: doc.id, ...doc.data() } as Team);
      });
      callback(teams);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, TEAMS_COLLECTION);
    });
  } catch (error) {
    console.error("Firebase error in subscribeToTeams:", error);
    return () => {};
  }
};

export const saveTeam = async (team: Omit<Team, 'id' | 'createdAt'>): Promise<string> => {
  checkGuestRestricted();
  try {
    const docRef = await addDoc(collection(db, TEAMS_COLLECTION), {
      ...team,
      createdAt: Date.now(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, TEAMS_COLLECTION);
    return '';
  }
};

export const subscribeToExercises = (callback: (exercises: Exercise[]) => void) => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return () => {};
  }

  const userProfileRef = doc(db, 'users', currentUser.uid);
  let unsubCollection: (() => void) | null = null;

  const unsubProfile = onSnapshot(userProfileRef, (docSnap) => {
    if (unsubCollection) unsubCollection();

    const profileData = docSnap.data();
    const role = profileData?.role;
    
    if (role === 'neuanmeldung') {
      callback([]);
      return;
    }

    const canSeeAllExercises = profileData?.canSeeAllExercises;
    const visibleExerciseCreators = profileData?.visibleExerciseCreators || profileData?.visibleTrainers || [];

    let q;
    // Superuser, admin, cheftrainer, or canSeeAll can list everything
    if (role === 'superuser' || role === 'admin' || role === 'cheftrainer' || canSeeAllExercises) {
      q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
    } else {
      // Must construct a targeted query matching our security rules
      const allowedCreators = [currentUser.uid, ...visibleExerciseCreators];
      q = query(
        collection(db, COLLECTION_NAME),
        where('createdBy', 'in', allowedCreators)
      );
    }

    unsubCollection = onSnapshot(q, (snapshot) => {
      const exercises: Exercise[] = [];
      snapshot.forEach((doc) => {
         const data = doc.data();
         exercises.push({ 
           id: doc.id, 
           ...data,
           goal: Array.isArray(data.goal) ? data.goal : (data.goal ? [data.goal] : []),
           principle: Array.isArray(data.principle) ? data.principle : (data.principle ? [data.principle] : []),
         } as Exercise);
      });
      exercises.sort((a, b) => b.createdAt - a.createdAt);
      callback(exercises);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
    });
  }, (error) => {
    console.error("Error fetching user profile for exercises subscription:", error);
  });

  return () => {
    unsubProfile();
    if (unsubCollection) unsubCollection();
  };
};

export const getExercisesAsync = async (): Promise<Exercise[]> => {
  try {
    const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    const exercises: Exercise[] = [];
    snapshot.forEach((doc) => {
      const data = doc.data();
      exercises.push({ 
        id: doc.id, 
        ...data,
        goal: Array.isArray(data.goal) ? data.goal : (data.goal ? [data.goal] : []),
        principle: Array.isArray(data.principle) ? data.principle : (data.principle ? [data.principle] : []),
      } as Exercise);
    });
    return exercises;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
    return [];
  }
};

export const saveExercise = async (exercise: Omit<Exercise, 'id' | 'createdAt'>): Promise<string> => {
  checkGuestRestricted();
  try {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...exercise,
      createdBy: exercise.createdBy || auth.currentUser?.uid,
      createdAt: Date.now(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
    return '';
  }
};

export const deleteExercise = async (id: string): Promise<void> => {
  checkGuestRestricted();
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${id}`);
  }
};

export const updateExercise = async (id: string, exercise: Partial<Omit<Exercise, 'id' | 'createdAt'>>): Promise<void> => {
  checkGuestRestricted();
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), exercise);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
  }
};

export const addExerciseRatingAsync = async (exerciseId: string, rating: ExerciseRating): Promise<void> => {
  try {
    const docRef = doc(db, COLLECTION_NAME, exerciseId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const currentRatings: ExerciseRating[] = docSnap.data().ratings || [];
      const updatedRatings = [
        ...currentRatings.filter((r) => r.userId !== rating.userId),
        rating
      ];
      await updateDoc(docRef, { ratings: updatedRatings });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${exerciseId}/ratings`);
    throw error;
  }
};

export const deleteExerciseRatingAsync = async (exerciseId: string, ratingId: string): Promise<void> => {
  try {
    const docRef = doc(db, COLLECTION_NAME, exerciseId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const currentRatings: ExerciseRating[] = docSnap.data().ratings || [];
      const updatedRatings = currentRatings.filter((r) => r.id !== ratingId);
      await updateDoc(docRef, { ratings: updatedRatings });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${exerciseId}/ratings`);
    throw error;
  }
};

export const subscribeToSessions = (callback: (sessions: TrainingSession[]) => void) => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return () => {};
  }

  const userProfileRef = doc(db, 'users', currentUser.uid);
  let unsubProfile: (() => void) | null = null;
  let unsubCreators: (() => void) | null = null;
  let unsubTeams: (() => void) | null = null;

  const parseDocToSession = (docSnap: any): TrainingSession => {
    const data = docSnap.data();
    let exerciseIds = data.exerciseIds || [];
    if (typeof exerciseIds === 'string') {
      try {
        const parsed = JSON.parse(exerciseIds);
        if (typeof parsed === 'string') {
          try {
            exerciseIds = JSON.parse(parsed);
          } catch (e) {
            exerciseIds = [];
          }
        } else {
          exerciseIds = parsed;
        }
      } catch (e) {
        exerciseIds = [];
      }
    }
    if (!Array.isArray(exerciseIds)) {
      exerciseIds = [];
    }
    return { id: docSnap.id, ...data, exerciseIds } as TrainingSession;
  };

  unsubProfile = onSnapshot(userProfileRef, (docSnap) => {
    if (unsubCreators) unsubCreators();
    if (unsubTeams) unsubTeams();

    const profileData = docSnap.data();
    const role = profileData?.role;

    if (role === 'neuanmeldung') {
      callback([]);
      return;
    }

    const canSeeAllSessions = profileData?.canSeeAllSessions;
    const visibleSessionCreators = profileData?.visibleSessionCreators || profileData?.visibleTrainers || [];
    const visibleSessionTeams = profileData?.visibleSessionTeams || [];

    if (role === 'superuser' || role === 'admin' || role === 'cheftrainer' || canSeeAllSessions) {
      const q = query(collection(db, SESSIONS_COLLECTION), orderBy('createdAt', 'desc'));
      unsubCreators = onSnapshot(q, (snapshot) => {
        const sessions: TrainingSession[] = [];
        snapshot.forEach((doc) => {
          sessions.push(parseDocToSession(doc));
        });
        callback(sessions);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, SESSIONS_COLLECTION);
      });
    } else {
      const allowedCreators = [currentUser.uid, ...visibleSessionCreators];
      let creatorSessions: TrainingSession[] = [];
      let teamSessions: TrainingSession[] = [];

      const emitCombined = () => {
        const map = new Map<string, TrainingSession>();
        creatorSessions.forEach(s => map.set(s.id, s));
        teamSessions.forEach(s => map.set(s.id, s));
        const combined = Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
        callback(combined);
      };

      const qCreators = query(
        collection(db, SESSIONS_COLLECTION),
        where('createdBy', 'in', allowedCreators)
      );

      unsubCreators = onSnapshot(qCreators, (snapshot) => {
        creatorSessions = [];
        snapshot.forEach((doc) => {
          creatorSessions.push(parseDocToSession(doc));
        });
        emitCombined();
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, SESSIONS_COLLECTION);
      });

      if (visibleSessionTeams.length > 0) {
        const qTeams = query(
          collection(db, SESSIONS_COLLECTION),
          where('team', 'in', visibleSessionTeams)
        );
        unsubTeams = onSnapshot(qTeams, (snapshot) => {
          teamSessions = [];
          snapshot.forEach((doc) => {
            teamSessions.push(parseDocToSession(doc));
          });
          emitCombined();
        }, (error) => {
          handleFirestoreError(error, OperationType.LIST, SESSIONS_COLLECTION);
        });
      } else {
        teamSessions = [];
        emitCombined();
      }
    }
  }, (error) => {
    console.error("Error fetching user profile for sessions subscription:", error);
  });

  return () => {
    if (unsubProfile) unsubProfile();
    if (unsubCreators) unsubCreators();
    if (unsubTeams) unsubTeams();
  };
};

export const saveSession = async (session: Omit<TrainingSession, 'id' | 'createdAt'>): Promise<string> => {
  checkGuestRestricted();
  try {
    const dataToSave = {
      ...session,
      exerciseIds: JSON.stringify(session.exerciseIds),
      createdBy: session.createdBy || auth.currentUser?.uid,
      createdAt: Date.now(),
    };
    const docRef = await addDoc(collection(db, SESSIONS_COLLECTION), dataToSave);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, SESSIONS_COLLECTION);
    return '';
  }
};

export const updateSession = async (id: string, session: Partial<Omit<TrainingSession, 'id' | 'createdAt'>>): Promise<void> => {
  checkGuestRestricted();
  try {
    const dataToUpdate: any = { ...session };
    if (session.exerciseIds) {
      dataToUpdate.exerciseIds = JSON.stringify(session.exerciseIds);
    }
    await updateDoc(doc(db, SESSIONS_COLLECTION, id), dataToUpdate);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${SESSIONS_COLLECTION}/${id}`);
  }
};

export const deleteSession = async (id: string): Promise<void> => {
  checkGuestRestricted();
  try {
    await deleteDoc(doc(db, SESSIONS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${SESSIONS_COLLECTION}/${id}`);
  }
};

// User Management Functions
export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  try {
    const userDoc = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc')));
    // In a real app we'd use getDoc, but for now let's use the provided pattern
    const snapshot = await getDocs(collection(db, 'users'));
    let profile: UserProfile | null = null;
    snapshot.forEach((doc) => {
      if (doc.id === uid) {
        profile = { uid: doc.id, ...doc.data() } as UserProfile;
      }
    });
    return profile;
  } catch (error) {
    console.error("Error fetching user profile:", error);
    return null;
  }
};

export const saveUserProfile = async (profile: UserProfile): Promise<void> => {
  try {
    await updateDoc(doc(db, 'users', profile.uid), profile as any);
  } catch (err: any) {
    if (err.code === 'not-found') {
      try {
        await setDoc(doc(db, 'users', profile.uid), profile);
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, `users/${profile.uid}`);
      }
    } else {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    }
  }
};

export const subscribeToUsers = (callback: (users: UserProfile[]) => void) => {
  return onSnapshot(collection(db, 'users'), (snapshot) => {
    const users: UserProfile[] = [];
    snapshot.forEach((doc) => {
      users.push({ uid: doc.id, ...doc.data() } as UserProfile);
    });
    callback(users);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'users');
  });
};

export const createInvitation = async (invitation: Omit<Invitation, 'id' | 'createdAt' | 'status'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'invitations'), {
    ...invitation,
    status: 'pending',
    createdAt: Date.now(),
  });
  return docRef.id;
};

export const subscribeToInvitations = (callback: (invitations: Invitation[]) => void) => {
  return onSnapshot(collection(db, 'invitations'), (snapshot) => {
    const invitations: Invitation[] = [];
    snapshot.forEach((doc) => {
      invitations.push({ id: doc.id, ...doc.data() } as Invitation);
    });
    callback(invitations);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'invitations');
  });
};

export const checkInvitation = async (email: string): Promise<Invitation | null> => {
  const snapshot = await getDocs(collection(db, 'invitations'));
  let found: Invitation | null = null;
  snapshot.forEach((doc) => {
    const data = doc.data();
    if (data.email.toLowerCase() === email.toLowerCase() && data.status === 'pending') {
      found = { id: doc.id, ...data } as Invitation;
    }
  });
  return found;
};

export const updateInvitationStatus = async (id: string, status: 'pending' | 'accepted'): Promise<void> => {
  await updateDoc(doc(db, 'invitations', id), { status });
};

export const deleteUserProfile = async (uid: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
};

export const deleteInvitation = async (id: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'invitations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `invitations/${id}`);
  }
};

export const createUserWithAuthAndProfile = async (
  email: string,
  pass: string,
  role: 'admin' | 'trainer',
  displayName: string
): Promise<string> => {
  const tempApp = initializeTempApp(firebaseConfig, "TempRegApp_" + Date.now());
  const tempAuth = getTempAuth(tempApp);
  
  try {
    // 1. Create user in Firebase Auth
    const userCredential = await createTempUser(tempAuth, email, pass);
    const newUid = userCredential.user.uid;
    
    // 2. Create the Firestore User Profile document
    const userDocRef = doc(db, 'users', newUid);
    const profile: UserProfile = {
      uid: newUid,
      email: email,
      displayName: displayName || email.split('@')[0],
      role: role,
      createdAt: Date.now(),
      visibleTrainers: [],
      canSeeAllExercises: false,
      canSeeAllSessions: false,
    };
    await setDoc(userDocRef, profile);
    
    // 3. Create a pre-accepted invitation document to complete the flow cleanly
    const inviteDocRef = doc(db, 'invitations', newUid);
    await setDoc(inviteDocRef, {
      email: email.toLowerCase(),
      role: role,
      invitedBy: auth.currentUser?.uid || 'superuser',
      status: 'accepted',
      createdAt: Date.now()
    });

    // 4. Cleanup temp session
    await tempSignOut(tempAuth);
    await deleteTempApp(tempApp);
    
    return newUid;
  } catch (error) {
    try {
      await deleteTempApp(tempApp);
    } catch (e) {}
    throw error;
  }
};

export const getPeriodizationPlanByIdAsync = async (id: string): Promise<any | null> => {
  try {
    const docSnap = await getDoc(doc(db, 'shared_plans', id));
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    return null;
  } catch (error) {
    console.error("Error getting shared plan:", error);
    return null;
  }
};

export const sharePeriodizationPlanAsync = async (plan: any, createdBy: string): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'shared_plans'), {
      ...plan,
      createdBy,
      sharedAt: Date.now()
    });
    return docRef.id;
  } catch (error) {
    console.error("Error sharing periodization plan:", error);
    throw error;
  }
};

export const subscribeToPeriodizationPlans = (callback: (plans: PeriodizationPlan[]) => void) => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return () => {};
  }

  const userProfileRef = doc(db, 'users', currentUser.uid);
  let unsubCollection: (() => void) | null = null;

  const unsubProfile = onSnapshot(userProfileRef, (docSnap) => {
    if (unsubCollection) unsubCollection();

    const profileData = docSnap.data();
    const role = profileData?.role;

    if (role === 'neuanmeldung') {
      callback([]);
      return;
    }

    const canSeeAllPlans = profileData?.canSeeAllSessions || profileData?.canSeeAllExercises || false;
    const visibleTrainers = profileData?.visibleTrainers || [];

    let q;
    if (role === 'superuser' || role === 'admin' || role === 'cheftrainer' || canSeeAllPlans) {
      q = query(collection(db, PLANS_COLLECTION), orderBy('createdAt', 'desc'));
    } else {
      const allowedCreators = [currentUser.uid, ...visibleTrainers];
      q = query(
        collection(db, PLANS_COLLECTION),
        where('createdBy', 'in', allowedCreators)
      );
    }

    unsubCollection = onSnapshot(q, (snapshot) => {
      const plans: PeriodizationPlan[] = [];
      snapshot.forEach((doc) => {
        plans.push({ id: doc.id, ...doc.data() } as PeriodizationPlan);
      });
      plans.sort((a, b) => b.createdAt - a.createdAt);
      callback(plans);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, PLANS_COLLECTION);
    });
  }, (error) => {
    console.error("Error fetching user profile for plans subscription:", error);
  });

  return () => {
    unsubProfile();
    if (unsubCollection) unsubCollection();
  };
};

export const savePeriodizationPlan = async (plan: Omit<PeriodizationPlan, 'id'> & { id?: string }): Promise<string> => {
  checkGuestRestricted();
  try {
    const creator = plan.createdBy || auth.currentUser?.uid || 'anonymous';
    const planId = plan.id || `plan-${Date.now()}`;
    const planData = {
      ...plan,
      id: planId,
      createdBy: creator,
      createdAt: plan.createdAt || Date.now(),
      updatedAt: Date.now()
    };
    await setDoc(doc(db, PLANS_COLLECTION, planId), planData);
    return planId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PLANS_COLLECTION);
    return '';
  }
};

export const deletePeriodizationPlan = async (id: string): Promise<void> => {
  checkGuestRestricted();
  try {
    await deleteDoc(doc(db, PLANS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${PLANS_COLLECTION}/${id}`);
  }
};

export const getPeriodizationPlanDocByIdAsync = async (id: string): Promise<PeriodizationPlan | null> => {
  try {
    const docSnap = await getDoc(doc(db, PLANS_COLLECTION, id));
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as PeriodizationPlan;
    }
    return null;
  } catch (error) {
    console.error("Error fetching periodization plan by ID:", error);
    return null;
  }
};

export const linkSessionToPeriodizationDay = async (
  planId: string, 
  weekId: string, 
  dayId: string, 
  sessionId: string
): Promise<boolean> => {
  try {
    const plan = await getPeriodizationPlanDocByIdAsync(planId);
    if (!plan) return false;

    const updatedWeeks = (plan.weeks || []).map(w => {
      if (w.id !== weekId) return w;
      const updatedDays = (w.trainingDays || []).map(d => {
        if (d.id !== dayId) return d;
        const currentIds = d.sessionIds || [];
        return {
          ...d,
          sessionIds: currentIds.includes(sessionId) ? currentIds : [...currentIds, sessionId]
        };
      });
      return { ...w, trainingDays: updatedDays };
    });

    await savePeriodizationPlan({
      ...plan,
      weeks: updatedWeeks,
      updatedAt: Date.now()
    });
    return true;
  } catch (err) {
    console.error("Error linking session to periodization day:", err);
    return false;
  }
};



