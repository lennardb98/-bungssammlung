import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, getDocs, updateDoc, getDoc, where, setDoc, writeBatch, QuerySnapshot, DocumentData } from 'firebase/firestore';
import { db, auth } from './firebase';
import { Exercise, TrainingSession, Team, UserProfile, Invitation, PeriodizationPlan, ExerciseRating, UserRole, ClubSetting, WeeklyTrainingDay, MesoWeek, RoleDefaultPermissions, MatchdayMeetingPlan } from '../types';
import { initializeApp as initializeTempApp, deleteApp as deleteTempApp } from 'firebase/app';
import { getAuth as getTempAuth, createUserWithEmailAndPassword as createTempUser, signOut as tempSignOut } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';
import { getISOWeekNumber, parseDateParts, getCanonicalPlanIdForTeam, GERMAN_WEEKDAY_NAMES, normalizePlanDates, getWeekMondayIso, getMondayIso, addDaysIso, weekdayOffset } from '../src/lib/dateUtils';

const COLLECTION_NAME = 'exercises';
const SESSIONS_COLLECTION = 'sessions';
const TEAMS_COLLECTION = 'teams';
const PLANS_COLLECTION = 'periodization_plans';
const CLUB_SETTINGS_COLLECTION = 'club_settings';
const ROLE_PERMISSIONS_COLLECTION = 'role_permissions';
const MATCHDAY_PLANS_COLLECTION = 'matchday_plans';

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
      const rawTeams: Team[] = [];
      const seenNames = new Map<string, Team>();
      const duplicateDocIdsToDelete: string[] = [];

      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Partial<Team>;
        const cleanName = (data.name || '').trim();
        if (!cleanName) return;
        const lowerKey = cleanName.toLowerCase();
        const teamObj: Team = {
          id: docSnap.id,
          ...data,
          name: cleanName
        } as Team;

        if (seenNames.has(lowerKey)) {
          // Found duplicate team document in Firestore (e.g. redundant U19)
          duplicateDocIdsToDelete.push(docSnap.id);
        } else {
          seenNames.set(lowerKey, teamObj);
          rawTeams.push(teamObj);
        }
      });

      // Safely cleanup duplicate team docs from Firestore in background
      if (duplicateDocIdsToDelete.length > 0) {
        duplicateDocIdsToDelete.forEach(dupId => {
          deleteDoc(doc(db, TEAMS_COLLECTION, dupId)).catch(() => {});
        });
      }

      callback(rawTeams);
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
  const cleanName = (team.name || '').trim();
  if (!cleanName) return '';
  try {
    // Check if team already exists before creating a duplicate
    const q = query(collection(db, TEAMS_COLLECTION));
    const snap = await getDocs(q);
    let existingId: string | null = null;
    snap.forEach((d) => {
      const data = d.data() as Partial<Team>;
      if ((data.name || '').trim().toLowerCase() === cleanName.toLowerCase()) {
        existingId = d.id;
      }
    });

    if (existingId) {
      return existingId;
    }

    const docRef = await addDoc(collection(db, TEAMS_COLLECTION), {
      ...team,
      name: cleanName,
      createdAt: Date.now(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, TEAMS_COLLECTION);
    return '';
  }
};

export interface RenameTeamResult {
  oldName: string;
  newName: string;
  updatedTeams: number;
  updatedSessions: number;
  updatedPlans: number;
  updatedUsers: number;
}

export const renameTeamGlobally = async (oldName: string, newName: string): Promise<RenameTeamResult> => {
  const cleanOld = oldName.trim();
  const cleanNew = newName.trim();
  if (!cleanOld || !cleanNew || cleanOld.toLowerCase() === cleanNew.toLowerCase()) {
    throw new Error("Ungültige oder identische Mannschaftsnamen für die Umbenennung.");
  }

  let updatedTeams = 0;
  let updatedSessions = 0;
  let updatedPlans = 0;
  let updatedUsers = 0;

  // 1. Teams collection
  const teamsSnap = await getDocs(collection(db, TEAMS_COLLECTION));
  let targetTeamDocExists = false;
  const teamsToUpdate: { id: string; password?: string }[] = [];

  teamsSnap.forEach(snap => {
    const data = snap.data();
    const name = String(data.name || '').trim();
    if (name.toLowerCase() === cleanNew.toLowerCase()) {
      targetTeamDocExists = true;
    }
    if (name.toLowerCase() === cleanOld.toLowerCase()) {
      teamsToUpdate.push({ id: snap.id, password: data.password });
    }
  });

  // 2. Sessions collection
  const sessionsSnap = await getDocs(collection(db, SESSIONS_COLLECTION));
  const sessionsToUpdate: string[] = [];
  sessionsSnap.forEach(snap => {
    const data = snap.data();
    const team = String(data.team || '').trim();
    if (team.toLowerCase() === cleanOld.toLowerCase()) {
      sessionsToUpdate.push(snap.id);
    }
  });

  // 3. Periodization plans collection
  const plansSnap = await getDocs(collection(db, PLANS_COLLECTION));
  const plansToUpdate: string[] = [];
  plansSnap.forEach(snap => {
    const data = snap.data();
    const team = String(data.team || '').trim();
    if (team.toLowerCase() === cleanOld.toLowerCase()) {
      plansToUpdate.push(snap.id);
    }
  });

  // 4. Users collection
  const usersSnap = await getDocs(collection(db, 'users'));
  const usersToUpdate: {
    id: string;
    updateData: {
      team?: string;
      visibleSessionTeams?: string[];
      visiblePeriodizationTeams?: string[];
    };
  }[] = [];

  usersSnap.forEach(snap => {
    const data = snap.data();
    const userTeam = String(data.team || '').trim();
    const sessionTeams: string[] = Array.isArray(data.visibleSessionTeams) ? data.visibleSessionTeams : [];
    const periodTeams: string[] = Array.isArray(data.visiblePeriodizationTeams) ? data.visiblePeriodizationTeams : [];

    let hasChange = false;
    const updateData: {
      team?: string;
      visibleSessionTeams?: string[];
      visiblePeriodizationTeams?: string[];
    } = {};

    if (userTeam.toLowerCase() === cleanOld.toLowerCase()) {
      updateData.team = cleanNew;
      hasChange = true;
    }

    if (sessionTeams.some(t => String(t).trim().toLowerCase() === cleanOld.toLowerCase())) {
      updateData.visibleSessionTeams = sessionTeams.map(t =>
        String(t).trim().toLowerCase() === cleanOld.toLowerCase() ? cleanNew : t
      );
      hasChange = true;
    }

    if (periodTeams.some(t => String(t).trim().toLowerCase() === cleanOld.toLowerCase())) {
      updateData.visiblePeriodizationTeams = periodTeams.map(t =>
        String(t).trim().toLowerCase() === cleanOld.toLowerCase() ? cleanNew : t
      );
      hasChange = true;
    }

    if (hasChange) {
      usersToUpdate.push({ id: snap.id, updateData });
    }
  });

  // Execute batch writes in batches of max 400 operations (Firestore limit is 500)
  const commitBatchOps = async (operations: ((batch: any) => void)[]) => {
    const CHUNK_SIZE = 400;
    for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
      const chunk = operations.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach(op => op(batch));
      await batch.commit();
    }
  };

  const allOps: ((batch: any) => void)[] = [];

  // Update or create teams
  if (teamsToUpdate.length > 0) {
    teamsToUpdate.forEach(t => {
      allOps.push(batch => {
        batch.update(doc(db, TEAMS_COLLECTION, t.id), { name: cleanNew });
      });
      updatedTeams++;
    });
  } else if (!targetTeamDocExists) {
    const newTeamRef = doc(collection(db, TEAMS_COLLECTION));
    allOps.push(batch => {
      batch.set(newTeamRef, {
        name: cleanNew,
        createdAt: Date.now()
      });
    });
    updatedTeams++;
  }

  // Update sessions
  sessionsToUpdate.forEach(id => {
    allOps.push(batch => {
      batch.update(doc(db, SESSIONS_COLLECTION, id), { team: cleanNew });
    });
    updatedSessions++;
  });

  // Update periodization plans
  plansToUpdate.forEach(id => {
    allOps.push(batch => {
      batch.update(doc(db, PLANS_COLLECTION, id), { team: cleanNew });
    });
    updatedPlans++;
  });

  // Update users
  usersToUpdate.forEach(u => {
    allOps.push(batch => {
      batch.update(doc(db, 'users', u.id), u.updateData);
    });
    updatedUsers++;
  });

  if (allOps.length > 0) {
    await commitBatchOps(allOps);
  }

  return {
    oldName: cleanOld,
    newName: cleanNew,
    updatedTeams,
    updatedSessions,
    updatedPlans,
    updatedUsers
  };
};

export const renameMultipleTeamsGlobally = async (
  renames: { oldName: string; newName: string }[]
): Promise<RenameTeamResult[]> => {
  const results: RenameTeamResult[] = [];
  for (const item of renames) {
    const res = await renameTeamGlobally(item.oldName, item.newName);
    results.push(res);
  }
  return results;
};

// Startet ein Collection-Abo, das nach dem Nutzerprofil gefiltert wird.
//
// Früher wurde das Collection-Abo bei *jeder* Änderung am eigenen Profil
// beendet und neu aufgebaut. Da beim Login immer `lastLogin` geschrieben wird,
// wurde so die komplette Collection direkt nach dem Start ein zweites Mal vom
// Server geladen – daher die gelegentlichen Sekunden ohne Daten.
// Jetzt bleibt das Abo bestehen; bei relevanten Profiländerungen (Rolle,
// Sichtbarkeiten) wird nur lokal neu gefiltert, andere Änderungen werden ignoriert.
const subscribeFilteredByProfile = <T>(
  collectionName: string,
  relevantProfileFields: string[],
  build: (snapshot: QuerySnapshot<DocumentData>, profileData: any, uid: string) => T[],
  callback: (items: T[]) => void,
  profileErrorLabel: string,
) => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return () => {};
  }

  const userProfileRef = doc(db, 'users', currentUser.uid);
  const q = query(collection(db, collectionName), orderBy('createdAt', 'desc'));
  let unsubCollection: (() => void) | null = null;
  let latestSnapshot: QuerySnapshot<DocumentData> | null = null;
  let profileData: any = undefined;
  let profileKey: string | null = null;

  const emit = () => {
    if (!latestSnapshot) return;
    callback(build(latestSnapshot, profileData, currentUser.uid));
  };

  const unsubProfile = onSnapshot(userProfileRef, (docSnap) => {
    const data = docSnap.data();
    const key = JSON.stringify(relevantProfileFields.map((f) => data?.[f] ?? null));
    if (key === profileKey) return; // z. B. nur lastLogin geändert
    profileKey = key;
    profileData = data;

    if (data?.role === 'neuanmeldung') {
      if (unsubCollection) {
        unsubCollection();
        unsubCollection = null;
        latestSnapshot = null;
      }
      callback([]);
      return;
    }

    if (!unsubCollection) {
      unsubCollection = onSnapshot(q, (snapshot) => {
        latestSnapshot = snapshot;
        emit();
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, collectionName);
      });
    } else {
      emit();
    }
  }, (error) => {
    console.error(`Error fetching user profile for ${profileErrorLabel} subscription:`, error);
  });

  return () => {
    unsubProfile();
    if (unsubCollection) unsubCollection();
  };
};

export const subscribeToExercises = (callback: (exercises: Exercise[]) => void) =>
  subscribeFilteredByProfile<Exercise>(
    COLLECTION_NAME,
    ['role', 'canSeeAllExercises', 'visibleExerciseCreators', 'visibleTrainers'],
    (snapshot, profileData, uid) => {
      const role = profileData?.role;
      const canSeeAllExercises = role === 'superuser' || (
        profileData?.canSeeAllExercises !== undefined
          ? profileData.canSeeAllExercises
          : (role === 'admin' || role === 'vereinsadmin' || role === 'cheftrainer')
      );
      const visibleExerciseCreators = (profileData?.visibleExerciseCreators || profileData?.visibleTrainers || []).map((id: string) => String(id).trim());
      const allowedCreatorsSet = new Set([uid, ...visibleExerciseCreators]);

      const exercises: Exercise[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        const isOwn = data.createdBy === uid || data.trainerId === uid;
        const isVisibleCreator = (data.createdBy && allowedCreatorsSet.has(data.createdBy)) || (data.trainerId && allowedCreatorsSet.has(data.trainerId));

        if (canSeeAllExercises || isOwn || isVisibleCreator) {
          exercises.push({
            id: doc.id,
            ...data,
            goal: Array.isArray(data.goal) ? data.goal : (data.goal ? [data.goal] : []),
            principle: Array.isArray(data.principle) ? data.principle : (data.principle ? [data.principle] : []),
          } as Exercise);
        }
      });
      exercises.sort((a, b) => b.createdAt - a.createdAt);
      return exercises;
    },
    callback,
    'exercises',
  );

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

export const subscribeToSessions = (callback: (sessions: TrainingSession[]) => void) =>
  subscribeFilteredByProfile<TrainingSession>(
    SESSIONS_COLLECTION,
    ['role', 'canSeeAllSessions', 'team', 'assignedTeams', 'visibleSessionTeams'],
    (snapshot, profileData, uid) => {
      const role = profileData?.role;
      const canSeeAllSessions = role === 'superuser' || (
        profileData?.canSeeAllSessions !== undefined
          ? profileData.canSeeAllSessions
          : (role === 'admin' || role === 'vereinsadmin' || role === 'cheftrainer')
      );

      const allowedTeams = Array.from(new Set([
        ...(profileData?.team ? [profileData.team] : []),
        ...(Array.isArray(profileData?.assignedTeams) ? profileData.assignedTeams : []),
        ...(Array.isArray(profileData?.visibleSessionTeams) ? profileData.visibleSessionTeams : [])
      ])).map((t: string) => String(t).trim().toLowerCase()).filter(Boolean);
      const allowedTeamsSet = new Set(allowedTeams);

      const sessions: TrainingSession[] = [];
      const seenIds = new Set<string>();
      snapshot.forEach((doc) => {
        if (seenIds.has(doc.id)) return;
        const s = parseDocToSession(doc);
        const isOwn = s.createdBy === uid;
        const sTeam = (s.team || "").trim().toLowerCase();
        const matchesTeam = sTeam !== "" && allowedTeamsSet.has(sTeam);

        if (canSeeAllSessions || isOwn || matchesTeam) {
          seenIds.add(doc.id);
          sessions.push(s);
        }
      });
      sessions.sort((a, b) => b.createdAt - a.createdAt);
      return sessions;
    },
    callback,
    'sessions',
  );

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
      dataToUpdate.exerciseIds = typeof session.exerciseIds === 'string' 
        ? session.exerciseIds 
        : JSON.stringify(session.exerciseIds);
    }
    // Deeply strip undefined properties to ensure Firestore updateDoc never fails with 'Unsupported field value: undefined'
    const cleanedData = JSON.parse(JSON.stringify(dataToUpdate));
    await updateDoc(doc(db, SESSIONS_COLLECTION, id), cleanedData);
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
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? ({ uid: snap.id, ...snap.data() } as UserProfile) : null;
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

/**
 * Liste aller Nutzer. Nur Admins dürfen sie lesen; für alle anderen wird die
 * Ablehnung still abgefangen (Trainernamen kommen dann aus den gespeicherten Daten).
 */
export const subscribeToUsers = (callback: (users: UserProfile[]) => void, onError?: (error: unknown) => void) => {
  return onSnapshot(collection(db, 'users'), (snapshot) => {
    const users: UserProfile[] = [];
    snapshot.forEach((doc) => {
      users.push({ uid: doc.id, ...doc.data() } as UserProfile);
    });
    callback(users);
  }, (error) => {
    if (onError) onError(error);
    else console.warn('Nutzerliste nicht lesbar:', error.code || error.message);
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
  role: UserRole,
  displayName: string,
  team?: string,
  verein?: string
): Promise<string> => {
  const tempApp = initializeTempApp(firebaseConfig, "TempRegApp_" + Date.now());
  const tempAuth = getTempAuth(tempApp);
  
  try {
    // 1. Create user in Firebase Auth
    const userCredential = await createTempUser(tempAuth, email, pass);
    const newUid = userCredential.user.uid;
    
    // 2. Create the Firestore User Profile document
    let roleDefaults: Partial<RoleDefaultPermissions> | null = null;
    try {
      const rolePermDoc = await getDoc(doc(db, ROLE_PERMISSIONS_COLLECTION, role));
      if (rolePermDoc.exists()) {
        roleDefaults = rolePermDoc.data() as Partial<RoleDefaultPermissions>;
      }
    } catch (e) {
      // ignore
    }

    const defaultSeeAll = role === 'superuser' || role === 'admin' || role === 'vereinsadmin' || role === 'cheftrainer';
    const userDocRef = doc(db, 'users', newUid);
    const profile: UserProfile = {
      uid: newUid,
      email: email,
      displayName: displayName || email.split('@')[0],
      role: role,
      createdAt: Date.now(),
      visibleTrainers: [],
      canSeeAllExercises: roleDefaults?.canSeeAllExercises !== undefined ? roleDefaults.canSeeAllExercises : defaultSeeAll,
      canSeeAllSessions: roleDefaults?.canSeeAllSessions !== undefined ? roleDefaults.canSeeAllSessions : defaultSeeAll,
      canSeeAllPeriodizations: roleDefaults?.canSeeAllPeriodizations !== undefined ? roleDefaults.canSeeAllPeriodizations : true,
      ...(roleDefaults?.visibleExerciseCreators ? { visibleExerciseCreators: roleDefaults.visibleExerciseCreators } : {}),
      ...(roleDefaults?.visibleSessionCreators ? { visibleSessionCreators: roleDefaults.visibleSessionCreators } : {}),
      ...(roleDefaults?.visibleSessionTeams ? { visibleSessionTeams: roleDefaults.visibleSessionTeams } : {}),
      ...(roleDefaults?.visiblePeriodizationCreators ? { visiblePeriodizationCreators: roleDefaults.visiblePeriodizationCreators } : {}),
      ...(roleDefaults?.visiblePeriodizationTeams ? { visiblePeriodizationTeams: roleDefaults.visiblePeriodizationTeams } : {}),
      ...(team ? { 
        team, 
        visibleSessionTeams: Array.from(new Set([...(roleDefaults?.visibleSessionTeams || []), team])), 
        visiblePeriodizationTeams: Array.from(new Set([...(roleDefaults?.visiblePeriodizationTeams || []), team])) 
      } : {}),
      ...(verein ? { verein } : {})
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
      const data: any = { id: docSnap.id, ...docSnap.data() };
      return Array.isArray(data.weeks) ? normalizePlanDates(data) : data;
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

export const subscribeToPeriodizationPlans = (callback: (plans: PeriodizationPlan[]) => void) =>
  // All active trainers who have access to the tab can see, edit and save all periodization plans
  subscribeFilteredByProfile<PeriodizationPlan>(
    PLANS_COLLECTION,
    ['role'],
    (snapshot) => {
      const plans: PeriodizationPlan[] = [];
      snapshot.forEach((doc) => {
        // Wochen-Daten immer passend zur echten Kalenderwoche ausliefern
        plans.push(normalizePlanDates({ id: doc.id, ...doc.data() } as PeriodizationPlan));
      });
      return plans;
    },
    callback,
    'periodization',
  );

export const savePeriodizationPlan = async (plan: Omit<PeriodizationPlan, 'id'> & { id?: string }): Promise<string> => {
  checkGuestRestricted();
  try {
    const creator = plan.createdBy || auth.currentUser?.uid || 'anonymous';
    const rawPlanId = plan.id || `plan-${Date.now()}`;
    // Sanitize document ID so it contains no forward slashes or invalid Firestore path characters
    const planId = rawPlanId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const planData: PeriodizationPlan = normalizePlanDates({
      ...plan,
      id: planId,
      createdBy: creator,
      createdAt: plan.createdAt || Date.now(),
      lastEditedBy: auth.currentUser?.uid || 'anonymous',
      lastEditedByName: auth.currentUser?.displayName || auth.currentUser?.email || undefined,
      updatedAt: Date.now()
    } as PeriodizationPlan);
    // Strip undefined properties deeply to guarantee clean Firestore write
    const cleanedPlanData = JSON.parse(JSON.stringify(planData));
    await setDoc(doc(db, PLANS_COLLECTION, planId), cleanedPlanData);
    return planId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PLANS_COLLECTION);
    throw error;
  }
};

export const deletePeriodizationPlan = async (id: string): Promise<void> => {
  checkGuestRestricted();
  try {
    const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
    await deleteDoc(doc(db, PLANS_COLLECTION, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${PLANS_COLLECTION}/${id}`);
  }
};

export const deleteAllPeriodizationPlansAsync = async (): Promise<void> => {
  checkGuestRestricted();
  try {
    const q = query(collection(db, PLANS_COLLECTION));
    const snapshot = await getDocs(q);
    const batch = writeBatch(db);
    snapshot.forEach((d) => {
      batch.delete(d.ref);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, PLANS_COLLECTION);
    throw error;
  }
};

export const getPeriodizationPlanDocByIdAsync = async (id: string): Promise<PeriodizationPlan | null> => {
  try {
    const docSnap = await getDoc(doc(db, PLANS_COLLECTION, id));
    if (docSnap.exists()) {
      return normalizePlanDates({ id: docSnap.id, ...docSnap.data() } as PeriodizationPlan);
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

export const syncSessionToPeriodizationDay = async (
  periodizationLink: { planId?: string; weekId?: string; dayId?: string; weekNumber?: number; dayName?: string } | undefined | null,
  sessionData: {
    title?: string;
    type?: "training" | "match" | "rest" | "other" | string;
    date?: string;
    team?: string;
    dayFunction?: string;
    learningGoal?: string;
    dailyGoal?: string;
    focus?: string;
    gamePhase?: string;
    principle?: string;
    methodology?: string;
    individualization?: string;
    intensity?: "Low" | "Medium" | "High" | "Recovery" | string;
    cognitiveLoad?: string;
    videoInput?: string;
    coachTeam?: string;
    athletics?: string;
    athleticNotes?: string;
    goalkeeper?: string;
    goalkeeperNotes?: string;
    specialistInput?: string;
    specialistCoach?: string;
    playerCount?: string | number;
    pitch?: string;
    durationMinutes?: number | string;
    notes?: string;
    weeklyGoal?: string;
  },
  sessionId?: string
): Promise<boolean> => {
  try {
    const plansToUpdate: { plan: PeriodizationPlan; docId: string }[] = [];

    // 1. Fetch by explicit planId if provided
    if (periodizationLink?.planId) {
      const directPlan = await getPeriodizationPlanDocByIdAsync(periodizationLink.planId);
      if (directPlan) {
        plansToUpdate.push({ plan: directPlan, docId: periodizationLink.planId });
      }
    }

    // 2. Fetch canonical plan for the team
    if (sessionData.team) {
      const canonicalId = getCanonicalPlanIdForTeam(sessionData.team);
      const canonicalPlan = await getPeriodizationPlanDocByIdAsync(canonicalId);
      if (canonicalPlan && !plansToUpdate.some(item => item.docId === canonicalId)) {
        plansToUpdate.push({ plan: canonicalPlan, docId: canonicalId });
      }
    }

    // 3. Query existing plans to catch any others by team or session id
    const q = query(collection(db, PLANS_COLLECTION));
    const snapshot = await getDocs(q);
    for (const d of snapshot.docs) {
      const p = normalizePlanDates({ id: d.id, ...d.data() } as PeriodizationPlan);
      if (plansToUpdate.some(item => item.docId === d.id)) continue;

      const hasSessionId = sessionId && p.weeks?.some(w => 
        w.trainingDays?.some(day => day.sessionIds?.includes(sessionId)) || 
        w.sessionIds?.includes(sessionId)
      );

      const matchesWeekId = periodizationLink?.weekId && p.weeks?.some(w => w.id === periodizationLink.weekId);

      const matchesTeam = sessionData.team && p.team && p.team.trim().toLowerCase() === sessionData.team.trim().toLowerCase();

      if (hasSessionId || matchesWeekId || matchesTeam) {
        plansToUpdate.push({ plan: p, docId: d.id });
      }
    }

    if (plansToUpdate.length === 0) return false;

    let anyModified = false;

    for (const item of plansToUpdate) {
      const plan = item.plan;
      let planModified = false;
      let currentWeeks = [...(plan.weeks || [])];

      // Zielwoche: Hat die Einheit ein Datum, ist es genau die Woche, in deren Montag–Sonntag das Datum liegt.
      // Nur ohne Datum zählt die gespeicherte Verknüpfung. Andere Wochen werden nie inhaltlich verändert.
      const targetKw = sessionData.date ? getISOWeekNumber(sessionData.date) : null;
      const sessionMonday = sessionData.date ? getMondayIso(sessionData.date) : "";
      let targetWeekIdx = sessionMonday
        ? currentWeeks.findIndex(w => getWeekMondayIso(w, plan.startDate) === sessionMonday)
        : currentWeeks.findIndex(w => {
            if (periodizationLink?.weekId && w.id === periodizationLink.weekId) return true;
            if (periodizationLink?.weekNumber !== undefined && w.weekNumber === periodizationLink.weekNumber) return true;
            if (sessionId && (w.sessionIds?.includes(sessionId) || w.trainingDays?.some(d => d.sessionIds?.includes(sessionId)))) return true;
            return false;
          });

      // If week does not exist yet and date is provided, create it!
      if (targetWeekIdx === -1 && sessionData.date && targetKw) {
        const parsed = parseDateParts(sessionData.date);
        if (parsed) {
          const d = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0));
          const dayOfWeek = d.getUTCDay() || 7;
          const mondayUtc = new Date(d.getTime() - (dayOfWeek - 1) * 86400000);
          const toIso = (dateObj: Date) => {
            const yyyy = dateObj.getUTCFullYear();
            const mm = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
            const dd = String(dateObj.getUTCDate()).padStart(2, "0");
            return `${yyyy}-${mm}-${dd}`;
          };
          const daysIso: string[] = [];
          for (let i = 0; i < 7; i++) {
            daysIso.push(toIso(new Date(mondayUtc.getTime() + i * 86400000)));
          }

          const newWeekDays: WeeklyTrainingDay[] = [];
          for (let i = 0; i < 7; i++) {
            const dayIso = daysIso[i];
            const dayName = GERMAN_WEEKDAY_NAMES[i];
            const isWeekendRest = i === 0 || i === 6;
            newWeekDays.push({
              id: `day-${dayIso}-${i}`,
              dayName,
              date: dayIso,
              sessionIds: [],
              type: isWeekendRest ? "rest" : "other",
              dayFunction: isWeekendRest ? "Regeneration / Ruhetag" : "Trainingsfrei",
              focus: isWeekendRest ? "Regeneration & Erholung" : "-",
              learningGoal: "",
              gamePhase: "",
              principle: "",
              methodology: "",
              intensity: "Low",
              cognitiveLoad: "Niedrig",
              durationMinutes: 0,
              notes: ""
            });
          }

          const newWeek: MesoWeek = {
            id: `week-${parsed.year}-KW${targetKw}-${(plan.team || "team").toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
            weekNumber: currentWeeks.length + 1,
            phaseId: plan.phases?.[0]?.id || "phase-1",
            calendarWeek: targetKw,
            dateRange: `KW ${targetKw}`,
            learningGoal: sessionData.weeklyGoal || `KW ${targetKw}`,
            tacticalFocus: sessionData.weeklyGoal || `KW ${targetKw}`,
            technicalFocus: "Technik- & Handlungsschnelligkeit",
            gamePhase: sessionData.gamePhase || "",
            principle: sessionData.principle || "",
            physicalLoad: "Medium",
            notes: "",
            exerciseIds: [],
            sessionIds: sessionId ? [sessionId] : [],
            trainingDays: newWeekDays
          };
          currentWeeks.push(newWeek);
          targetWeekIdx = currentWeeks.length - 1;
          planModified = true;
        }
      }

      // Keine passende Woche gefunden (und keine angelegt): diesen Plan nicht anfassen
      if (targetWeekIdx === -1) continue;

      const sessionOffset = sessionData.date && sessionMonday
        ? Math.round((Date.parse(sessionData.date + "T12:00:00Z") - Date.parse(sessionMonday + "T12:00:00Z")) / 86400000)
        : -1;

      const updatedWeeks = currentWeeks.map((w, wIdx) => {
        if (wIdx !== targetWeekIdx) {
          // Andere Wochen: nur eine alte Verknüpfung dieser Einheit entfernen, sonst nichts anfassen
          if (!sessionId) return w;
          const linkedHere = w.sessionIds?.includes(sessionId) || w.trainingDays?.some(d => d.sessionIds?.includes(sessionId));
          if (!linkedHere) return w;
          planModified = true;
          return {
            ...w,
            sessionIds: (w.sessionIds || []).filter(id => id !== sessionId),
            trainingDays: (w.trainingDays || []).map(d =>
              d.sessionIds?.includes(sessionId) ? { ...d, sessionIds: d.sessionIds.filter(id => id !== sessionId) } : d
            ),
          };
        }

        let weekModified = false;

        const updatedDays = (w.trainingDays || []).map(d => {
          const isTargetDay = sessionOffset >= 0
            ? weekdayOffset(d.dayName) === sessionOffset
            : (periodizationLink?.dayId && d.id === periodizationLink.dayId) ||
              (sessionId && d.sessionIds?.includes(sessionId)) ||
              (periodizationLink?.dayName && d.dayName === periodizationLink.dayName);

          if (!isTargetDay) {
            // derselbe Termin kann nur an einem Tag der Woche hängen
            if (sessionId && d.sessionIds?.includes(sessionId)) {
              weekModified = true;
              planModified = true;
              return { ...d, sessionIds: d.sessionIds.filter(id => id !== sessionId) };
            }
            return d;
          }

          weekModified = true;
          planModified = true;

          const currentSessionIds = d.sessionIds || [];
          const nextSessionIds = sessionId && !currentSessionIds.includes(sessionId)
            ? [...currentSessionIds, sessionId]
            : currentSessionIds;

          // Effective learning/daily goal
          const effectiveGoal = sessionData.learningGoal !== undefined
            ? sessionData.learningGoal
            : (sessionData.focus !== undefined ? sessionData.focus : (d.learningGoal || d.dailyGoal || d.focus || ""));

          // Datum und Wochentag ergeben sich aus der Woche – der Tag liegt ja schon im richtigen Datum
          const effectiveDate = sessionOffset >= 0 && w ? (sessionData.date as string) : d.date;
          const effectiveDayName = d.dayName;

          // Effective athletics and goalkeeper notes
          const effectiveAthletics = sessionData.athletics !== undefined 
            ? sessionData.athletics 
            : (sessionData.athleticNotes !== undefined ? sessionData.athleticNotes : d.athletics);

          const effectiveGoalkeeper = sessionData.goalkeeper !== undefined 
            ? sessionData.goalkeeper 
            : (sessionData.goalkeeperNotes !== undefined ? sessionData.goalkeeperNotes : d.goalkeeper);

          let effectiveSpecialistInput = d.specialistInput;
          let effectiveSpecialistCoach = d.specialistCoach;
          if (effectiveAthletics || effectiveGoalkeeper) {
            const parts = [
              effectiveAthletics ? `Athletik: ${effectiveAthletics}` : "",
              effectiveGoalkeeper ? `TW: ${effectiveGoalkeeper}` : ""
            ].filter(Boolean);
            if (parts.length > 0) {
              effectiveSpecialistInput = parts.join(" | ");
              effectiveSpecialistCoach = parts.join(" | ");
            }
          }

          // The week dramaturgy is the primary authority for day.type (training, match, rest).
          // We NEVER use text heuristics like titleLower.includes("spiel"), which incorrectly turned
          // common drills like "Passspiel" or "Positionsspiel" into matchdays.
          let effectiveType = d.type;
          if (sessionData.type !== undefined && sessionData.type !== "") {
            effectiveType = sessionData.type as any;
          } else if (!effectiveType) {
            effectiveType = "training";
          }

          return {
            ...d,
            dayName: effectiveDayName,
            date: effectiveDate,
            type: effectiveType || d.type || "training",
            dayFunction: sessionData.dayFunction !== undefined ? sessionData.dayFunction : d.dayFunction,
            mdType: sessionData.dayFunction !== undefined ? sessionData.dayFunction : (d.mdType || d.dayFunction),
            learningGoal: effectiveGoal,
            dailyGoal: effectiveGoal,
            focus: effectiveGoal,
            gamePhase: sessionData.gamePhase !== undefined ? sessionData.gamePhase : d.gamePhase,
            principle: sessionData.principle !== undefined ? sessionData.principle : d.principle,
            methodology: sessionData.methodology !== undefined ? sessionData.methodology : d.methodology,
            individualization: sessionData.individualization !== undefined ? sessionData.individualization : d.individualization,
            intensity: sessionData.intensity !== undefined ? (sessionData.intensity as any) : d.intensity,
            cognitiveLoad: sessionData.cognitiveLoad !== undefined ? sessionData.cognitiveLoad : d.cognitiveLoad,
            videoInput: sessionData.videoInput !== undefined ? sessionData.videoInput : d.videoInput,
            coachTeam: sessionData.coachTeam !== undefined ? sessionData.coachTeam : d.coachTeam,
            athletics: effectiveAthletics,
            goalkeeper: effectiveGoalkeeper,
            specialistInput: effectiveSpecialistInput,
            specialistCoach: effectiveSpecialistCoach,
            playerCount: sessionData.playerCount !== undefined ? sessionData.playerCount : d.playerCount,
            pitch: sessionData.pitch !== undefined ? sessionData.pitch : d.pitch,
            durationMinutes: sessionData.durationMinutes !== undefined 
              ? (Number(sessionData.durationMinutes) || 0) 
              : d.durationMinutes,
            notes: sessionData.notes !== undefined ? sessionData.notes : d.notes,
            sessionIds: nextSessionIds
          };
        });

        let updatedWeek = { ...w, trainingDays: updatedDays };
        if (sessionId && !updatedWeek.sessionIds?.includes(sessionId)) {
          updatedWeek.sessionIds = [...(updatedWeek.sessionIds || []), sessionId];
        }

        // Also update weekly goal in the periodization plan if modified in session
        if (sessionData.weeklyGoal !== undefined && sessionData.weeklyGoal.trim() !== "") {
          weekModified = true;
          planModified = true;
          updatedWeek.learningGoal = sessionData.weeklyGoal;
          updatedWeek.tacticalFocus = sessionData.weeklyGoal;
          if (updatedWeek.weeklyGoalDetails) {
            updatedWeek.weeklyGoalDetails = {
              ...updatedWeek.weeklyGoalDetails,
              goalDescription: sessionData.weeklyGoal
            };
          } else {
            updatedWeek.weeklyGoalDetails = {
              goalDescription: sessionData.weeklyGoal,
              principles: []
            };
          }
        }

        return weekModified ? updatedWeek : w;
      });

      if (planModified) {
        anyModified = true;
        await savePeriodizationPlan({
          ...plan,
          weeks: updatedWeeks,
          updatedAt: Date.now()
        });
      }
    }

    return anyModified;
  } catch (err) {
    console.error("Error syncing session data to periodization day:", err);
    return false;
  }
};

export const syncPeriodizationDayToSessions = async (
  day: WeeklyTrainingDay,
  week?: MesoWeek,
  planTeam?: string,
  extraOptions?: {
    previousDayName?: string;
    targetDate?: string;
    planId?: string;
  }
): Promise<void> => {
  try {
    const targetSessionIds = new Set<string>(day.sessionIds || []);

    // Also find any sessions that match the date and team directly
    const effectiveDate = day.date || extraOptions?.targetDate;
    if (effectiveDate && planTeam) {
      try {
        const q = query(
          collection(db, SESSIONS_COLLECTION),
          where('date', '==', effectiveDate)
        );
        const snap = await getDocs(q);
        snap.forEach(d => {
          const s = d.data();
          if ((s.team || '').trim().toLowerCase() === planTeam.trim().toLowerCase()) {
            targetSessionIds.add(d.id);
          }
        });
      } catch (qErr) {
        // ignore if query fails
      }
    }

    if (targetSessionIds.size === 0) return;

    const effWeeklyGoal = week?.weeklyGoalDetails?.goalDescription || week?.learningGoal || week?.tacticalFocus;

    for (const sid of targetSessionIds) {
      const updates: any = {};
      if (day.type !== undefined) updates.type = day.type;
      if (day.dayFunction !== undefined) updates.dayFunction = day.dayFunction;
      if (day.learningGoal !== undefined || day.dailyGoal !== undefined || day.focus !== undefined) {
        updates.learningGoal = day.learningGoal || day.dailyGoal || day.focus || "";
      }
      if (day.gamePhase !== undefined) updates.gamePhase = day.gamePhase;
      if (day.principle !== undefined) updates.principle = day.principle;
      if (day.methodology !== undefined) updates.methodology = day.methodology;
      if (day.individualization !== undefined) updates.individualization = day.individualization;
      if (day.intensity !== undefined) updates.intensity = day.intensity;
      if (day.cognitiveLoad !== undefined) updates.cognitiveLoad = day.cognitiveLoad;
      if (day.videoInput !== undefined) updates.videoInput = day.videoInput;
      if (day.coachTeam !== undefined) updates.coachTeam = day.coachTeam;
      if (day.athletics !== undefined || day.specialistInput !== undefined) {
        updates.athletics = day.athletics || day.specialistInput || "";
        updates.athleticNotes = day.athletics || day.specialistInput || "";
      }
      if (day.goalkeeper !== undefined) {
        updates.goalkeeper = day.goalkeeper || "";
        updates.goalkeeperNotes = day.goalkeeper || "";
      }
      if (day.playerCount !== undefined) updates.playerCount = day.playerCount;
      if (day.pitch !== undefined) updates.pitch = day.pitch;
      if (day.durationMinutes !== undefined) updates.durationMinutes = day.durationMinutes;
      if (day.notes !== undefined) updates.notes = day.notes;

      if (effectiveDate) updates.date = effectiveDate;

      if (effWeeklyGoal) {
        updates.weeklyGoal = effWeeklyGoal;
      }

      if (week) {
        updates["periodizationLink.dayId"] = day.id;
        updates["periodizationLink.dayName"] = day.dayName;
        updates["periodizationLink.weekId"] = week.id;
        updates["periodizationLink.weekNumber"] = week.weekNumber;
        if (extraOptions?.planId) {
          updates["periodizationLink.planId"] = extraOptions.planId;
        }
        if (week.calendarWeek) {
          updates["periodizationLink.calendarWeek"] = String(week.calendarWeek);
        }
        if (effWeeklyGoal) {
          updates["periodizationLink.weeklyGoal"] = effWeeklyGoal;
        }
      }

      if (planTeam && !updates.team) updates.team = planTeam;

      await updateSession(sid, updates);
    }
  } catch (err) {
    console.error("Error syncing periodization day to sessions:", err);
  }
};

/**
 * Compresses an image file to a clean base64 data URL with constrained width/height and quality
 * to guarantee optimal rendering performance and Firestore document limits.
 */
export const compressImageFile = (
  file: File, 
  maxWidth = 1920, 
  maxHeight = 1080, 
  quality = 0.82
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
      img.src = e.target?.result as string;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
};

/**
 * Subscribe to all Club Branding / Setting documents in real-time.
 */
export const subscribeToClubSettings = (callback: (settings: ClubSetting[]) => void) => {
  const q = query(collection(db, CLUB_SETTINGS_COLLECTION), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const settings: ClubSetting[] = [];
      snapshot.forEach((docSnap) => {
        settings.push({ id: docSnap.id, ...docSnap.data() } as ClubSetting);
      });
      callback(settings);
    },
    (error) => {
      console.warn("Could not load club settings snapshot:", error);
      callback([]);
    }
  );
};

/**
 * Save or update club settings (e.g. background photo for Landing Page)
 */
export const saveClubSetting = async (
  setting: Partial<ClubSetting> & { verein: string }
): Promise<string> => {
  try {
    const trimmedVerein = setting.verein.trim();
    if (!trimmedVerein) throw new Error("Vereinsname darf nicht leer sein.");

    // Create a predictable document ID or use existing ID
    const docId = setting.id || trimmedVerein.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const docRef = doc(db, CLUB_SETTINGS_COLLECTION, docId);

    const dataToSave = {
      verein: trimmedVerein,
      backgroundImage: setting.backgroundImage || null,
      overlayOpacity: setting.overlayOpacity !== undefined ? setting.overlayOpacity : 0.4,
      logoUrl: setting.logoUrl || null,
      themeColor: setting.themeColor || null,
      updatedBy: auth.currentUser?.uid || 'admin',
      updatedAt: Date.now(),
    };

    await setDoc(docRef, dataToSave, { merge: true });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, CLUB_SETTINGS_COLLECTION);
    throw error;
  }
};

/**
 * Delete a club setting
 */
export const deleteClubSetting = async (id: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, CLUB_SETTINGS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${CLUB_SETTINGS_COLLECTION}/${id}`);
    throw error;
  }
};

/**
 * Subscribe to configured role default permissions
 */
export const subscribeToRolePermissions = (
  callback: (rolePerms: Record<string, RoleDefaultPermissions>) => void
) => {
  return onSnapshot(
    collection(db, ROLE_PERMISSIONS_COLLECTION),
    (snapshot) => {
      const perms: Record<string, RoleDefaultPermissions> = {};
      snapshot.forEach((docSnap) => {
        perms[docSnap.id] = { role: docSnap.id as UserRole, ...docSnap.data() } as RoleDefaultPermissions;
      });
      callback(perms);
    },
    (error) => {
      console.warn("Could not subscribe to role_permissions, using defaults:", error);
      callback({});
    }
  );
};

/**
 * Save or update default visibility permissions for a specific role
 */
export const saveRolePermission = async (
  permission: RoleDefaultPermissions
): Promise<void> => {
  try {
    const docRef = doc(db, ROLE_PERMISSIONS_COLLECTION, permission.role);
    const dataToSave = {
      ...permission,
      updatedAt: Date.now()
    };
    await setDoc(docRef, dataToSave, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ROLE_PERMISSIONS_COLLECTION}/${permission.role}`);
    throw error;
  }
};

/**
 * Batch-apply visibility permissions to all existing users with a given role
 */
export const applyRolePermissionsToUsersOfRole = async (
  role: UserRole,
  permissions: {
    canSeeAllExercises: boolean;
    canSeeAllSessions: boolean;
    canSeeAllPeriodizations: boolean;
    visibleExerciseCreators?: string[];
    visibleSessionCreators?: string[];
    visibleSessionTeams?: string[];
    visiblePeriodizationCreators?: string[];
    visiblePeriodizationTeams?: string[];
  }
): Promise<number> => {
  try {
    const usersSnapshot = await getDocs(
      query(collection(db, 'users'), where('role', '==', role))
    );
    if (usersSnapshot.empty) return 0;

    const batch = writeBatch(db);
    let count = 0;
    usersSnapshot.forEach((userDoc) => {
      batch.update(userDoc.ref, {
        canSeeAllExercises: permissions.canSeeAllExercises,
        canSeeAllSessions: permissions.canSeeAllSessions,
        canSeeAllPeriodizations: permissions.canSeeAllPeriodizations,
        ...(permissions.visibleExerciseCreators ? { visibleExerciseCreators: permissions.visibleExerciseCreators } : {}),
        ...(permissions.visibleSessionCreators ? { visibleSessionCreators: permissions.visibleSessionCreators } : {}),
        ...(permissions.visibleSessionTeams ? { visibleSessionTeams: permissions.visibleSessionTeams } : {}),
        ...(permissions.visiblePeriodizationCreators ? { visiblePeriodizationCreators: permissions.visiblePeriodizationCreators } : {}),
        ...(permissions.visiblePeriodizationTeams ? { visiblePeriodizationTeams: permissions.visiblePeriodizationTeams } : {}),
      });
      count++;
    });

    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users_role_${role}`);
    throw error;
  }
};

export const subscribeToMatchdayPlans = (callback: (plans: MatchdayMeetingPlan[]) => void) => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return () => {};
  }
  const q = query(collection(db, MATCHDAY_PLANS_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(q, (snapshot) => {
    const plans: MatchdayMeetingPlan[] = [];
    snapshot.forEach((doc) => {
      plans.push({ id: doc.id, ...doc.data() } as MatchdayMeetingPlan);
    });
    callback(plans);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, MATCHDAY_PLANS_COLLECTION);
  });
};

export const saveMatchdayPlan = async (plan: Omit<MatchdayMeetingPlan, 'id'> & { id?: string }): Promise<string> => {
  try {
    const creator = plan.createdBy || auth.currentUser?.uid || 'superuser';
    const rawId = plan.id || `matchday-${Date.now()}`;
    const planId = rawId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const dataToSave: MatchdayMeetingPlan = {
      ...plan,
      id: planId,
      createdBy: creator,
      createdAt: plan.createdAt || Date.now(),
      updatedAt: Date.now()
    };
    const cleanedData = JSON.parse(JSON.stringify(dataToSave));
    await setDoc(doc(db, MATCHDAY_PLANS_COLLECTION, planId), cleanedData);
    return planId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, MATCHDAY_PLANS_COLLECTION);
    return '';
  }
};

export const deleteMatchdayPlan = async (id: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, MATCHDAY_PLANS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${MATCHDAY_PLANS_COLLECTION}/${id}`);
  }
};





