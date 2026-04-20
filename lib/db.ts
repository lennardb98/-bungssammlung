import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, getDocs, updateDoc, getDoc, where } from 'firebase/firestore';
import { db, auth } from './firebase';
import { Exercise, TrainingSession, Team, UserProfile, Invitation } from '../types';

const COLLECTION_NAME = 'exercises';
const SESSIONS_COLLECTION = 'sessions';
const TEAMS_COLLECTION = 'teams';

enum OperationType {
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

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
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
  try {
    const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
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
      callback(exercises);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
    });
  } catch (error) {
    console.error("Firebase error in subscribeToExercises:", error);
    return () => {};
  }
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
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${id}`);
  }
};

export const updateExercise = async (id: string, exercise: Partial<Omit<Exercise, 'id' | 'createdAt'>>): Promise<void> => {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), exercise);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
  }
};

export const subscribeToSessions = (callback: (sessions: TrainingSession[]) => void) => {
  try {
    const q = query(collection(db, SESSIONS_COLLECTION), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
      const sessions: TrainingSession[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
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
        sessions.push({ id: doc.id, ...data, exerciseIds } as TrainingSession);
      });
      callback(sessions);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, SESSIONS_COLLECTION);
    });
  } catch (error) {
    console.error("Firebase error in subscribeToSessions:", error);
    return () => {};
  }
};

export const saveSession = async (session: Omit<TrainingSession, 'id' | 'createdAt'>): Promise<string> => {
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
  await updateDoc(doc(db, 'users', profile.uid), profile as any).catch(async (err) => {
    // If doc doesn't exist, create it
    if (err.code === 'not-found') {
      await addDoc(collection(db, 'users'), profile);
    } else {
      throw err;
    }
  });
};

export const subscribeToUsers = (callback: (users: UserProfile[]) => void) => {
  return onSnapshot(collection(db, 'users'), (snapshot) => {
    const users: UserProfile[] = [];
    snapshot.forEach((doc) => {
      users.push({ uid: doc.id, ...doc.data() } as UserProfile);
    });
    callback(users);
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
