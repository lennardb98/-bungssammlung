import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, getDocs, getDocsFromServer, updateDoc, getDoc, where, setDoc, writeBatch, runTransaction, deleteField, arrayRemove, Query, QueryDocumentSnapshot, DocumentData, DocumentReference, UpdateData } from 'firebase/firestore';
import type { PictureFields, StoredExercise } from '../src/lib/pictureCleanup';
import { db, auth } from './firebase';
import { Exercise, TrainingSession, Team, UserProfile, Invitation, PeriodizationPlan, ExerciseRating, UserRole, ClubSetting, RoleDefaultPermissions, MatchdayMeetingPlan, Club, ExerciseSharing, ShareLevel, ExerciseLevel } from '../types';
import { initializeApp as initializeTempApp, deleteApp as deleteTempApp } from 'firebase/app';
import { getAuth as getTempAuth, createUserWithEmailAndPassword as createTempUser, signOut as tempSignOut } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';
import { getCanonicalPlanIdForTeam, normalizePlanDates, setPlanClub } from '../src/lib/dateUtils';
import { AccessScope, SCOPE_PROFILE_FIELDS, getAccessScope, isTeamInScope } from '../src/lib/teamAccess';
import { HOME_CLUB_ID, StoredData, planClubAssignment, planClubMove, exerciseOwner, isSharedWith, scopeFor } from '../src/lib/clubs';
import { withExercise } from '../src/lib/sessionDraft';
import { isInPackage, planLevels, planStatus } from '../src/lib/plans';
import { ACCOUNT_DATA, AccountData, FieldChange, TransferEntry, mergeLog } from '../src/lib/oldAccount';
import { UnitIndex, applyUnitsToPlan, buildUnitLink, computeUnitUpdates, fillUnitFromDay, indexUnits, placeUnitInPlan, removeUnitFromPlan, rescuePlanTexts, stripUnitRefs } from '../src/lib/sharedUnit';

const COLLECTION_NAME = 'exercises';
const SESSIONS_COLLECTION = 'sessions';
const TEAMS_COLLECTION = 'teams';
const PLANS_COLLECTION = 'periodization_plans';
const CLUB_SETTINGS_COLLECTION = 'club_settings';
const ROLE_PERMISSIONS_COLLECTION = 'role_permissions';
const MATCHDAY_PLANS_COLLECTION = 'matchday_plans';

const CLUBS_COLLECTION = 'clubs';

// --- Verein des angemeldeten Trainers ---
// Neue Daten bekommen immer den eigenen Verein, Listen fragen nur nach ihm.
let me: { uid: string; clubId: string | null; shareExercises: ShareLevel; isSuperuser: boolean; planEnded: boolean; noPlans: boolean } | null = null;

/** Bei jeder Änderung am eigenen Profil aufrufen. */
export const rememberProfile = (uid: string, profile: Partial<UserProfile> | null | undefined) => {
  me = {
    uid,
    clubId: profile?.clubId || null,
    shareExercises: profile?.shareExercises || 'none',
    isSuperuser: profile?.role === 'superuser' || auth.currentUser?.email === '24lennardb@gmail.com',
    planEnded: planStatus(profile) === 'expired',
    noPlans: profile?.plan === 'planung' && profile.role !== 'superuser',
  };
  setPlanClub(me.clubId);
};

const loadMe = async () => {
  const uid = auth.currentUser?.uid;
  if (uid && me?.uid !== uid) rememberProfile(uid, (await getDoc(doc(db, 'users', uid))).data());
  return uid ? me : null;
};

/** Feld für neue Dokumente. Leer, solange noch keine Vereine zugeordnet sind. */
const clubField = async (): Promise<{ clubId?: string }> => {
  const clubId = (await loadMe())?.clubId;
  return clubId ? { clubId } : {};
};

const checkMayWrite = () => {
  if (me?.uid === auth.currentUser?.uid && me?.planEnded) {
    throw new Error('Dein Abo ist abgelaufen. Du kannst alles lesen, aber erst nach der Verlängerung wieder speichern.');
  }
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

const buildTeams = (docs: Docs): Team[] => {
  const seen = new Set<string>();
  return docs
    .map((d) => ({ ...d.data(), id: d.id, name: (d.data().name || '').trim() }) as Team)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .filter((t) => {
      // Doppelt angelegte Mannschaften eines Vereins nur einmal zeigen
      const key = `${t.clubId || ''}/${t.name.toLowerCase()}`;
      if (!t.name || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

/** Mannschaften des eigenen Vereins */
export const subscribeToTeams = (callback: (teams: Team[]) => void) =>
  subscribeFilteredByProfile<Team>(TEAMS_COLLECTION, ['role', 'clubId'], buildTeams, callback, 'teams', wholeClub);

/** Mannschaften aller Vereine, nur für den Superuser (Nutzerverwaltung) */
export const subscribeToAllTeams = (callback: (teams: Team[]) => void) =>
  onSnapshot(collection(db, TEAMS_COLLECTION), (snapshot) => callback(buildTeams(snapshot.docs)), (error) => {
    console.error('Mannschaften nicht lesbar:', error);
  });

export const saveTeam = async (team: Omit<Team, 'id' | 'createdAt'>): Promise<string> => {
  checkMayWrite();
  const cleanName = (team.name || '').trim();
  if (!cleanName) return '';
  try {
    // Check if team already exists before creating a duplicate
    const club = await clubField();
    const q = club.clubId ? query(collection(db, TEAMS_COLLECTION), where('clubId', '==', club.clubId)) : query(collection(db, TEAMS_COLLECTION));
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
      ...club,
      name: cleanName,
      createdAt: Date.now(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, TEAMS_COLLECTION);
    return '';
  }
};

// --- Zugriff pro Mannschaft ---
// Die Datenbank lehnt Abfragen über alle Einheiten oder Pläne ab, wenn jemand nicht alles sehen darf.
// Dann wird je freigegebener Mannschaft und für die eigenen Dokumente einzeln gefragt.

const EVERYTHING: AccessScope = { all: true, teams: [] };

/** Alles im eigenen Verein, z. B. Mannschaften */
const wholeClub = (profileData: any): AccessScope => ({ ...EVERYTHING, ...(profileData?.clubId ? { clubId: profileData.clubId } : {}) });

/** Übungen: eigener Verein, dazu das Übungspaket aus dem Abo */
const exerciseScope = (profileData: any): AccessScope => ({ ...wholeClub(profileData), levels: planLevels(profileData), onlyTeasers: planStatus(profileData) === 'expired' });

const scopeOf = (profileData: any): AccessScope =>
  auth.currentUser?.email === '24lennardb@gmail.com' ? wholeClub(profileData) : getAccessScope(profileData);

const scopedQueries = (collectionName: string, scope: AccessScope, uid: string): Query[] => {
  const all = collection(db, collectionName);
  if (scope.onlyTeasers) {
    return [query(all, where('createdBy', '==', uid)), query(all, where('trainerId', '==', uid)), query(all, where('teaser', '==', true))];
  }
  if (scope.clubId) {
    // Ohne orderBy: Verein plus Sortierung bräuchte einen eigenen Index in Firebase. Sortiert wird in der App.
    const club = where('clubId', '==', scope.clubId);
    if (collectionName === COLLECTION_NAME) {
      return [
        query(all, club), query(all, where('scope', '==', 'global')), query(all, where('createdBy', '==', uid)),
        ...(scope.levels || []).map((level) => query(all, where('level', '==', level))),
      ];
    }
    if (scope.all) return [query(all, club)];
    return [query(all, club, where('createdBy', '==', uid)), ...scope.teams.map((team) => query(all, club, where('team', '==', team)))];
  }
  if (scope.all) return [query(all, orderBy('createdAt', 'desc'))];
  return [query(all, where('createdBy', '==', uid)), ...scope.teams.map((team) => query(all, where('team', '==', team)))];
};

type Docs = QueryDocumentSnapshot<DocumentData>[];
const mergeDocs = (lists: Docs[]): Docs => Array.from(new Map(lists.flat().map((d) => [d.id, d])).values());

interface SnapshotInfo {
  scope: AccessScope;
  /** true, wenn alle Abfragen vom Server beantwortet sind und nichts fehlen kann */
  complete: boolean;
}

/** Hört auf alle erlaubten Dokumente und meldet sich, sobald jede Abfrage einen ersten Stand hat. */
const watchScoped = (collectionName: string, scope: AccessScope, uid: string, onDocs: (docs: Docs, info: SnapshotInfo) => void) => {
  const queries = scopedQueries(collectionName, scope, uid);
  const results: { docs: Docs; complete: boolean }[] = [];
  const report = () => {
    if (queries.some((_, i) => !results[i])) return;
    onDocs(mergeDocs(results.map((r) => r.docs)), { scope, complete: results.every((r) => r.complete) });
  };
  const unsubs = queries.map((q, i) =>
    onSnapshot(q, (snapshot) => {
      results[i] = { docs: snapshot.docs, complete: !snapshot.metadata.fromCache };
      report();
    }, (error) => {
      console.error(`Abfrage in ${collectionName} fehlgeschlagen:`, error);
      results[i] = { docs: results[i]?.docs || [], complete: false };
      report();
    }));
  return () => unsubs.forEach((unsub) => unsub());
};

// Startet ein Collection-Abo, das nach dem Nutzerprofil gefiltert wird.
//
// Früher wurde das Collection-Abo bei *jeder* Änderung am eigenen Profil
// beendet und neu aufgebaut. Da beim Login immer `lastLogin` geschrieben wird,
// wurde so die komplette Collection direkt nach dem Start ein zweites Mal vom
// Server geladen – daher die gelegentlichen Sekunden ohne Daten.
// Jetzt bleibt das Abo bestehen; bei relevanten Profiländerungen (Rolle,
// Sichtbarkeiten) wird nur lokal neu gefiltert, andere Änderungen werden ignoriert.
// Neu abgefragt wird nur, wenn sich die freigegebenen Mannschaften ändern (`scopeFor`).
const subscribeFilteredByProfile = <T>(
  collectionName: string,
  relevantProfileFields: string[],
  build: (docs: Docs, profileData: any, uid: string) => T[],
  callback: (items: T[], info: SnapshotInfo) => void,
  profileErrorLabel: string,
  scopeFor: (profileData: any) => AccessScope = scopeOf,
) => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return () => {};
  }

  const userProfileRef = doc(db, 'users', currentUser.uid);
  let unsubCollection: (() => void) | null = null;
  let latest: { docs: Docs; info: SnapshotInfo } | null = null;
  let profileData: any = undefined;
  let profileKey: string | null = null;
  let scopeKey: string | null = null;

  const emit = () => {
    if (!latest) return;
    callback(build(latest.docs, profileData, currentUser.uid), latest.info);
  };

  const unsubProfile = onSnapshot(userProfileRef, (docSnap) => {
    const data = docSnap.data();
    rememberProfile(currentUser.uid, data);
    const key = JSON.stringify(relevantProfileFields.map((f) => data?.[f] ?? null));
    if (key === profileKey) return; // z. B. nur lastLogin geändert
    profileKey = key;
    profileData = data;

    if (data?.role === 'neuanmeldung' || (collectionName === PLANS_COLLECTION && me?.noPlans)) {
      unsubCollection?.();
      unsubCollection = null;
      latest = null;
      scopeKey = null;
      callback([], { scope: { all: false, teams: [] }, complete: false });
      return;
    }

    const scope = scopeFor(data);
    if (JSON.stringify(scope) === scopeKey) {
      emit();
      return;
    }
    scopeKey = JSON.stringify(scope);
    unsubCollection?.();
    latest = null;
    unsubCollection = watchScoped(collectionName, scope, currentUser.uid, (docs, info) => {
      latest = { docs, info };
      emit();
    });
  }, (error) => {
    console.error(`Error fetching user profile for ${profileErrorLabel} subscription:`, error);
  });

  return () => {
    unsubProfile();
    unsubCollection?.();
  };
};

export const subscribeToExercises = (callback: (exercises: Exercise[]) => void) =>
  subscribeFilteredByProfile<Exercise>(
    COLLECTION_NAME,
    ['role', 'canSeeAllExercises', 'visibleExerciseCreators', 'visibleTrainers', 'clubId', 'plan', 'exercisePackage', 'planEndsAt'],
    (snapshot, profileData, uid) => {
      const role = profileData?.role;
      const ended = planStatus(profileData) === 'expired';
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

        if (isOwn || isInPackage(data, profileData) || (!ended && (canSeeAllExercises || isVisibleCreator || isSharedWith(data, profileData?.clubId)))) {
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
    exerciseScope,
  );

/** Mit wem teilt dieser Trainer? Profile anderer Trainer darf nur die Verwaltung lesen, sonst gilt „nicht teilen“. */
const shareLevelOf = async (uid: string): Promise<ShareLevel> => {
  const who = await loadMe();
  if (!uid || uid === who?.uid) return who?.shareExercises || 'none';
  return getDoc(doc(db, 'users', uid)).then((d) => d.data()?.shareExercises || 'none', () => 'none');
};

export const saveExercise = async (exercise: Omit<Exercise, 'id' | 'createdAt'>): Promise<string> => {
  checkMayWrite();
  try {
    const club = await clubField();
    // Eine Kopie gehört nicht zum Übungspaket, das legt nur der Superuser fest
    const { level: _level, teaser: _teaser, ...copy } = exercise;
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...copy,
      ...club,
      ...(club.clubId ? { scope: scopeFor(exercise.sharing, await shareLevelOf(exerciseOwner(exercise))) } : {}),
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
  checkMayWrite();
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${id}`);
  }
};

export const updateExercise = async (id: string, exercise: Partial<Omit<Exercise, 'id' | 'createdAt'>>): Promise<void> => {
  checkMayWrite();
  try {
    const ref = doc(db, COLLECTION_NAME, id);
    let sharing: Partial<Exercise> = {};
    if (exercise.trainerId && (await clubField()).clubId) {
      // Neuer Trainer eingetragen: Dann gilt dessen Einstellung, nicht die bisherige
      const before = (await getDoc(ref)).data() as Exercise | undefined;
      if (before && exerciseOwner(before) !== exercise.trainerId) {
        sharing = { sharing: 'default', scope: scopeFor('default', await shareLevelOf(exercise.trainerId)) };
      }
    }
    await updateDoc(ref, { ...exercise, ...sharing });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
  }
};

/** Ausnahme für eine einzelne Übung, oder „default“: wie im Profil eingestellt. */
export const setExerciseSharing = async (id: string, sharing: ExerciseSharing): Promise<void> => {
  checkMayWrite();
  const level = (await loadMe())?.shareExercises;
  await updateDoc(doc(db, COLLECTION_NAME, id), { sharing, scope: scopeFor(sharing, level) });
};

/** Einstellung im Profil: gilt für alle eigenen Übungen ohne eigene Ausnahme. */
export const setShareExercises = async (level: ShareLevel): Promise<void> => {
  checkMayWrite();
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  // Zuerst die Übungen: Bricht es ab, steht im Profil noch der alte Stand und es lässt sich wiederholen
  const found = await Promise.all(['createdBy', 'trainerId'].map((field) => getDocs(query(collection(db, COLLECTION_NAME), where(field, '==', uid)))));
  const own = new Map(found.flatMap((s) => s.docs).filter((d) => exerciseOwner(d.data()) === uid).map((d) => [d.id, d]));
  await updateInBatches(Array.from(own.values())
    .map((d) => ({ ref: d.ref, now: d.data().scope, scope: scopeFor(d.data().sharing, level) }))
    .filter((c) => c.now !== c.scope)
    .map((c) => ({ ref: c.ref, data: { scope: c.scope } })));
  await updateDoc(doc(db, 'users', uid), { shareExercises: level });
};

/** Firestore erlaubt 500 Änderungen auf einmal. */
const updateInBatches = async (changes: { ref: DocumentReference; data: UpdateData<DocumentData> }[], onProgress?: (done: number) => void) => {
  for (let i = 0; i < changes.length; i += 400) {
    const batch = writeBatch(db);
    changes.slice(i, i + 400).forEach((c) => batch.update(c.ref, c.data));
    await batch.commit();
    onProgress?.(Math.min(i + 400, changes.length));
  }
};

export const addExerciseRatingAsync = async (exerciseId: string, rating: ExerciseRating): Promise<void> => {
  try {
    const docRef = doc(db, COLLECTION_NAME, exerciseId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const currentRatings: ExerciseRating[] = docSnap.data().ratings || [];
      // Firestore lehnt undefined ab, z. B. bei einer Bewertung ohne Kommentar
      const cleanRating = Object.fromEntries(Object.entries(rating).filter(([, value]) => value !== undefined)) as unknown as ExerciseRating;
      const updatedRatings = [
        ...currentRatings.filter((r) => r.userId !== rating.userId),
        cleanRating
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
    SCOPE_PROFILE_FIELDS,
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

export const updateSession = async (id: string, session: Partial<Omit<TrainingSession, 'id' | 'createdAt'>>): Promise<void> => {
  checkMayWrite();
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

/** Legt eine Übung ans Ende einer Einheit oder nimmt sie wieder heraus, ohne gleichzeitige Änderungen zu überschreiben. */
export const setExerciseInSession = async (sessionId: string, exerciseId: string, add: boolean): Promise<void> => {
  checkMayWrite();
  const ref = doc(db, SESSIONS_COLLECTION, sessionId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Die Einheit gibt es nicht mehr.');
    tx.update(ref, {
      exerciseIds: JSON.stringify(withExercise(parseDocToSession(snap).exerciseIds, exerciseId, add)),
      lastEditedBy: auth.currentUser?.uid || '',
      lastEditedByName: auth.currentUser?.displayName || auth.currentUser?.email || 'Trainer',
      updatedAt: Date.now(),
    });
  });
};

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
 * Merkt im Profil, dass zum Training an diesem Tag gefragt wurde. Liefert false,
 * wenn das schon passiert ist, z. B. auf einem anderen Gerät.
 */
export const claimFeedbackPromptAsync = (uid: string, sessionDate: string): Promise<boolean> =>
  runTransaction(db, async (tx) => {
    const ref = doc(db, 'users', uid);
    const promptedUntil = (await tx.get(ref)).data()?.feedbackPromptedUntil;
    if (promptedUntil && promptedUntil >= sessionDate) return false;
    tx.update(ref, { feedbackPromptedUntil: sessionDate });
    return true;
  });

/**
 * Liste aller Nutzer. Nur Admins dürfen sie lesen; für alle anderen wird die
 * Ablehnung still abgefangen (Trainernamen kommen dann aus den gespeicherten Daten).
 */
export const subscribeToUsers = (callback: (users: UserProfile[]) => void, onError?: (error: unknown) => void) => {
  let closed = false;
  let unsub = () => {};
  const fail = (error: any) => {
    if (onError) onError(error);
    else console.warn('Nutzerliste nicht lesbar:', error?.code || error?.message);
  };
  // Admins sehen die Trainer ihres Vereins, der Superuser alle
  loadMe().then((who) => {
    if (closed) return;
    const all = collection(db, 'users');
    const q = who?.clubId && !who.isSuperuser ? query(all, where('clubId', '==', who.clubId)) : all;
    unsub = onSnapshot(q, (snapshot) => callback(snapshot.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile)), fail);
  }).catch(fail);
  return () => {
    closed = true;
    unsub();
  };
};

export const createInvitation = async (invitation: Omit<Invitation, 'id' | 'createdAt' | 'status'>): Promise<string> => {
  // Die E-Mail ist die ID, damit die Datenbank-Regeln die eingeladene Rolle prüfen können
  const id = invitation.email.trim().toLowerCase();
  await setDoc(doc(db, 'invitations', id), {
    ...invitation,
    status: 'pending',
    createdAt: Date.now(),
  });
  return id;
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

/** Offene Einladung zur eigenen E-Mail. Die Liste aller Einladungen darf nur der Superuser lesen. */
export const checkInvitation = async (email: string): Promise<Invitation | null> => {
  const id = email.trim().toLowerCase();
  if (!id) return null;
  const snap = await getDoc(doc(db, 'invitations', id));
  const data = snap.data();
  return data?.status === 'pending' ? ({ id: snap.id, ...data } as Invitation) : null;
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
  verein?: string,
  clubId?: string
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
        // Mannschaften und Ersteller in den Rollen-Vorgaben gehören zum eigenen Verein
        if (clubId && clubId !== (await loadMe())?.clubId) {
          const { canSeeAllExercises, canSeeAllSessions, canSeeAllPeriodizations } = roleDefaults;
          roleDefaults = { canSeeAllExercises, canSeeAllSessions, canSeeAllPeriodizations };
        }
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
      canSeeAllPeriodizations: roleDefaults?.canSeeAllPeriodizations !== undefined ? roleDefaults.canSeeAllPeriodizations : role === 'superuser',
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
      ...(verein ? { verein } : {}),
      ...(clubId ? { clubId } : {})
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

// --- Gemeinsame Einheit: Pläne werden immer mit den aktuellen Einheiten aus dem Kalender ausgeliefert ---

/** Letzter bekannter Stand aller Einheiten bzw. der Pläne, wie sie in der Datenbank stehen */
let knownUnits = new Map<string, TrainingSession>();
let storedPlans = new Map<string, PeriodizationPlan>();

const isUnitMarkedInStoredPlan = (planId: string, sessionId: string) =>
  !!storedPlans.get(planId)?.weeks?.some((w) => w.trainingDays?.some((d) => d.unitId === sessionId));

interface SingleUnit {
  unsub: () => void;
  session?: TrainingSession | null;
  waited: boolean;
}

export const subscribeToPeriodizationPlans = (callback: (plans: PeriodizationPlan[]) => void) => {
  let plans: PeriodizationPlan[] | null = null;
  let units: UnitIndex | null = null;
  let loadedUnits: { sessions: TrainingSession[]; info: SnapshotInfo } | null = null;
  let unsubUnits: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let closed = false;
  // Einheiten, auf die ein Plan verweist, die aber nicht unter den Mannschaften gefunden wurden:
  // gelöscht, verschoben oder mit anders geschriebenem Mannschaftsnamen. `null` heißt gelöscht.
  const singles = new Map<string, SingleUnit>();

  // Plan und Einheiten werden zusammen gespeichert, kommen aber als zwei Meldungen an.
  // Kurz bündeln, damit nie ein Zwischenstand angezeigt wird.
  const emit = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      if (closed || !plans) return;
      if (plans.length > 0 && !units) return;
      const current = units;
      callback(current ? plans.map((p) => applyUnitsToPlan(p, current)) : plans);
    }, 0);
  };

  const watchSingle = (id: string) => {
    const entry: SingleUnit = { unsub: () => {}, waited: false };
    singles.set(id, entry);
    entry.unsub = onSnapshot(doc(db, SESSIONS_COLLECTION, id), (snap) => {
      if (snap.metadata.fromCache && !snap.exists()) return;
      entry.session = snap.exists() ? parseDocToSession(snap) : null;
      updateUnits();
    }, (error) => console.error('Einheit des Wochenplans konnte nicht geladen werden:', error));
    // Ohne Netz nicht endlos auf die Antwort warten
    setTimeout(() => {
      entry.waited = true;
      if (entry.session === undefined) updateUnits();
    }, 3000);
  };

  const updateUnits = () => {
    if (closed || !loadedUnits) return;
    const { sessions, info } = loadedUnits;
    const uid = auth.currentUser?.uid;
    const found = new Map(sessions.map((s) => [s.id, s]));
    let complete = info.complete;
    let waiting = false;
    if (!info.scope.all) {
      const referenced = (plans || []).flatMap((p) => (p.weeks || []).flatMap((w) => (w.trainingDays || []).map((d) => d.unitId)));
      for (const id of new Set(referenced)) {
        if (!id || found.has(id)) continue;
        if (!singles.has(id)) watchSingle(id);
        const { session, waited } = singles.get(id)!;
        // Noch keine Antwort: Der Plantag behält so lange seinen Inhalt
        if (session === undefined) {
          complete = false;
          waiting ||= !waited;
        } else if (session) found.set(id, session);
      }
    }
    // Beim ersten Laden kurz warten, sonst ginge eine sofortige Änderung nicht in die Einheit
    if (waiting && !units) return;
    const all = Array.from(found.values());
    // Nur Einheiten merken, die auch gespeichert werden dürfen. Sonst würde der ganze Plan abgelehnt.
    knownUnits = new Map(
      all.filter((s) => info.scope.all || s.createdBy === uid || isTeamInScope(info.scope, s.team)).map((s) => [s.id, s])
    );
    units = indexUnits(all, complete);
    emit();
  };

  // Alle erlaubten Einheiten, nicht nur die im Kalender eingeblendeten: Sonst sähe eine
  // ausgeblendete Einheit wie eine gelöschte aus.
  const subscribeUnits = () => {
    unsubUnits = subscribeFilteredByProfile<TrainingSession>(
      SESSIONS_COLLECTION,
      SCOPE_PROFILE_FIELDS,
      (docs) => docs.map(parseDocToSession),
      (sessions, info) => {
        loadedUnits = { sessions, info };
        updateUnits();
      },
      'periodization units',
    );
  };

  // Wer für eine Mannschaft freigegeben ist, darf ihren Plan sehen, bearbeiten und speichern
  const unsubPlans = subscribeFilteredByProfile<PeriodizationPlan>(
    PLANS_COLLECTION,
    [...SCOPE_PROFILE_FIELDS, 'plan'],
    (docs) =>
      docs
        // Wochen-Daten immer passend zur echten Kalenderwoche ausliefern
        .map((d) => normalizePlanDates({ id: d.id, ...d.data() } as PeriodizationPlan))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    (loaded) => {
      plans = loaded;
      storedPlans = new Map(loaded.map((p) => [p.id, p]));
      if (loaded.length > 0 && !unsubUnits) subscribeUnits();
      else updateUnits();
      emit();
    },
    'periodization',
  );

  return () => {
    closed = true;
    if (timer) clearTimeout(timer);
    unsubPlans();
    unsubUnits?.();
    singles.forEach((entry) => entry.unsub());
  };
};

const stripPlanTemplates = (plan: PeriodizationPlan): PeriodizationPlan => ({
  ...plan,
  ...(plan.defaultWeeklyTemplate ? { defaultWeeklyTemplate: stripUnitRefs(plan.defaultWeeklyTemplate) } : {}),
  ...(plan.customWeeklyTemplates
    ? { customWeeklyTemplates: plan.customWeeklyTemplates.map((t) => ({ ...t, days: stripUnitRefs(t.days || []) })) }
    : {}),
});

/** Plan so aufbereiten, wie er in die Datenbank geschrieben wird. */
const buildPlanDoc = (plan: Omit<PeriodizationPlan, 'id'> & { id?: string }): PeriodizationPlan => {
  const rawPlanId = plan.id || `plan-${Date.now()}`;
  // Sanitize document ID so it contains no forward slashes or invalid Firestore path characters
  const planId = rawPlanId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const planData = normalizePlanDates(stripPlanTemplates({
    ...(me?.uid === auth.currentUser?.uid && me?.clubId ? { clubId: me.clubId } : {}),
    ...plan,
    id: planId,
    createdBy: plan.createdBy || auth.currentUser?.uid || 'anonymous',
    createdAt: plan.createdAt || Date.now(),
    lastEditedBy: auth.currentUser?.uid || 'anonymous',
    lastEditedByName: auth.currentUser?.displayName || auth.currentUser?.email || undefined,
    updatedAt: Date.now()
  } as PeriodizationPlan));
  // Strip undefined properties deeply to guarantee clean Firestore write
  return JSON.parse(JSON.stringify(planData));
};

/**
 * Speichert unter der Plan-ID der Mannschaft. Gehört sie schon einem anderen Verein, z. B. weil die gleichnamige Mannschaft
 * mit ihrem Trainer gewechselt ist, bekommt der neue Plan eine eigene ID und überschreibt den fremden nicht.
 */
const withFreePlanId = async (planDoc: any, write: (planDoc: any) => Promise<void>): Promise<string> => {
  const own = me?.clubId;
  const next = () => { planDoc = { ...planDoc, id: `${planDoc.id}--${own}` }; };
  const known = (storedPlans.get(planDoc.id) as { clubId?: string } | undefined)?.clubId === own;
  if (own && !known && me?.isSuperuser) {
    for (;;) {
      const found = await getDoc(doc(db, PLANS_COLLECTION, planDoc.id));
      if (!found.exists() || found.data().clubId === planDoc.clubId) break;
      next();
    }
  }
  try {
    await write(planDoc);
  } catch (error) {
    // Alle außer dem Superuser dürfen einen fremden Plan weder lesen noch ändern
    if (!own || known || me?.isSuperuser || !isPermissionDenied(error)) throw error;
    next();
    await write(planDoc);
  }
  return planDoc.id;
};

export const savePeriodizationPlan = async (plan: Omit<PeriodizationPlan, 'id'> & { id?: string }): Promise<string> => {
  checkMayWrite();
  try {
    await loadMe();
    return await withFreePlanId(buildPlanDoc(plan), (planDoc) => setDoc(doc(db, PLANS_COLLECTION, planDoc.id), planDoc));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PLANS_COLLECTION);
    throw error;
  }
};

/**
 * Speichert einen Wochenplan zusammen mit den Einheiten, die darin geändert wurden – alles oder nichts.
 * `base` ist der Plan vor der Bearbeitung. Einheiten, die nicht angefasst wurden, bleiben unberührt.
 */
export const savePeriodizationPlanWithUnits = async (
  plan: PeriodizationPlan,
  base: PeriodizationPlan | null
): Promise<string> => {
  checkMayWrite();
  await loadMe();
  const planDoc = buildPlanDoc(plan);
  const updates = computeUnitUpdates(base, planDoc, knownUnits, (id) => isUnitMarkedInStoredPlan(planDoc.id, id));
  const editor = {
    lastEditedBy: auth.currentUser?.uid || 'anonymous',
    lastEditedByName: auth.currentUser?.displayName || auth.currentUser?.email || 'Trainer',
    updatedAt: Date.now(),
  };
  const units = Array.from(updates, ([id, changes]) => ({ id, data: JSON.parse(JSON.stringify({ ...changes, ...editor })) }));
  // Sofort merken: Die nächste Änderung kann kommen, bevor die Datenbank sich zurückmeldet
  units.forEach((u) => knownUnits.set(u.id, { ...knownUnits.get(u.id)!, ...u.data }));
  try {
    return await withFreePlanId(planDoc, (target) => {
      const batch = writeBatch(db);
      batch.set(doc(db, PLANS_COLLECTION, target.id), target);
      units.forEach((u) => batch.update(doc(db, SESSIONS_COLLECTION, u.id), u.data));
      return batch.commit();
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PLANS_COLLECTION);
    throw error;
  }
};

export const deletePeriodizationPlan = async (id: string): Promise<void> => {
  checkMayWrite();
  try {
    const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
    await deleteDoc(doc(db, PLANS_COLLECTION, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${PLANS_COLLECTION}/${id}`);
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

const loadStoredPlans = async (): Promise<PeriodizationPlan[]> => {
  const uid = auth.currentUser?.uid || '';
  const profile = (await getDoc(doc(db, 'users', uid))).data();
  rememberProfile(uid, profile);
  if (me?.noPlans) return [];
  const scope = scopeOf(profile);
  const snapshots = await Promise.all(scopedQueries(PLANS_COLLECTION, scope, uid).map((q) => getDocs(q)));
  return mergeDocs(snapshots.map((s) => s.docs)).map((d) => normalizePlanDates({ ...d.data(), id: d.id } as PeriodizationPlan));
};

const isPermissionDenied = (error: unknown) => (error as { code?: string })?.code === 'permission-denied';

/**
 * Speichert eine Einheit aus dem Kalender und trägt sie im selben Schritt in den Wochenplan der
 * Mannschaft ein. Wochentag und KW ergeben sich aus dem Datum. Liefert die ID der Einheit.
 */
export const saveSessionWithPlans = async (
  session: Partial<TrainingSession>,
  options: {
    id?: string | null;
    previous?: TrainingSession | null;
    /** false: „Beides beibehalten“ – die Inhalte des Plantags bleiben, wie sie sind */
    updateContent?: boolean;
    /** Plantexte übernehmen, die in der Einheit leer sind (neue Einheit, nicht aus dem Plan geöffnet) */
    keepFilled?: boolean;
  } = {}
): Promise<string> => {
  checkMayWrite();
  const { updateContent = true, keepFilled = false } = options;
  const previous = options.previous || (options.id ? knownUnits.get(options.id) : null);
  const ref = options.id ? doc(db, SESSIONS_COLLECTION, options.id) : doc(collection(db, SESSIONS_COLLECTION));
  let data: any = { ...session };
  delete data.id;
  const changedPlans: PeriodizationPlan[] = [];

  try {
    const plans = await loadStoredPlans();
    const preferred = session.periodizationLink?.planId || (session.team ? getCanonicalPlanIdForTeam(session.team) : '');
    plans.sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred));
    let linked = false;
    if (previous && updateContent) data = { ...data, ...rescuePlanTexts(plans, previous, data) };
    for (const plan of plans) {
      const result = placeUnitInPlan(plan, { ...(previous || {}), ...data, id: ref.id }, {
        previous,
        updateContent,
        keepFilled,
        isUnitAt: (id, date) => knownUnits.get(id)?.date === date,
      });
      if (result.plan !== plan) changedPlans.push(result.plan);
      if (result.week && result.day && !linked) {
        linked = true;
        data.periodizationLink = buildUnitLink(plan, result.week, result.day);
        if (keepFilled && result.day.unitId === ref.id) data = { ...data, ...fillUnitFromDay(data, result.day) };
      }
    }
  } catch (error) {
    console.error('Wochenpläne konnten nicht geladen werden, nur die Einheit wird gespeichert:', error);
    changedPlans.length = 0;
  }

  const docData = JSON.parse(JSON.stringify({
    ...data,
    ...(data.exerciseIds
      ? { exerciseIds: typeof data.exerciseIds === 'string' ? data.exerciseIds : JSON.stringify(data.exerciseIds) }
      : {}),
    ...(options.id ? {} : { ...(await clubField()), createdBy: session.createdBy || auth.currentUser?.uid, createdAt: Date.now() }),
  }));

  const commit = async (plans: PeriodizationPlan[]) => {
    const batch = writeBatch(db);
    if (options.id) batch.update(ref, docData);
    else batch.set(ref, docData);
    plans.forEach((p) => batch.set(doc(db, PLANS_COLLECTION, p.id), buildPlanDoc(p)));
    await batch.commit();
  };

  try {
    try {
      await commit(changedPlans);
    } catch (error) {
      if (!isPermissionDenied(error) || changedPlans.length === 0) throw error;
      // Kein Schreibrecht auf den Plan: Die Einheit selbst darf trotzdem gespeichert werden
      await commit([]);
    }
  } catch (error) {
    handleFirestoreError(error, options.id ? OperationType.UPDATE : OperationType.CREATE, SESSIONS_COLLECTION);
    throw error;
  }
  return ref.id;
};

/** Löscht eine Einheit überall: im Kalender und in den Wochenplänen. */
export const deleteSessionWithPlans = async (session: TrainingSession): Promise<void> => {
  checkMayWrite();
  try {
    const plans = await loadStoredPlans();
    const batch = writeBatch(db);
    batch.delete(doc(db, SESSIONS_COLLECTION, session.id));
    for (const plan of plans) {
      const cleaned = removeUnitFromPlan(plan, session.id, session);
      if (cleaned !== plan) batch.set(doc(db, PLANS_COLLECTION, plan.id), buildPlanDoc(cleaned));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${SESSIONS_COLLECTION}/${session.id}`);
    throw error;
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
    const ownClub = (await loadMe())?.clubId ?? null;
    usersSnapshot.docs.filter((d) => (d.data().clubId ?? null) === ownClub).forEach((userDoc) => {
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

export const subscribeToMatchdayPlans = (callback: (plans: MatchdayMeetingPlan[]) => void) =>
  subscribeFilteredByProfile<MatchdayMeetingPlan>(
    MATCHDAY_PLANS_COLLECTION,
    ['role', 'clubId'],
    (docs) => docs.map((d) => ({ ...d.data(), id: d.id }) as MatchdayMeetingPlan).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    callback,
    'matchday plans',
    wholeClub,
  );

export const saveMatchdayPlan = async (plan: Omit<MatchdayMeetingPlan, 'id'> & { id?: string }): Promise<string> => {
  try {
    const creator = plan.createdBy || auth.currentUser?.uid || 'superuser';
    const rawId = plan.id || `matchday-${Date.now()}`;
    const planId = rawId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const dataToSave: MatchdayMeetingPlan = {
      ...(await clubField()),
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






/** Alle Übungen unverändert vom Server, für die Sicherung. */
export const getRawExercisesFromServer = async (): Promise<StoredExercise[]> =>
  (await getDocsFromServer(collection(db, COLLECTION_NAME))).docs.map((d) => ({ ...d.data(), id: d.id }));

/** Einheiten und Wochenpläne, nur um ihre Größe anzuzeigen. */
export const getSessionsAndPlansFromServer = async (): Promise<{ sessions: unknown[]; plans: unknown[] }> => {
  const [sessions, plans] = await Promise.all(
    [SESSIONS_COLLECTION, PLANS_COLLECTION].map(async (name) => (await getDocsFromServer(collection(db, name))).docs.map((d) => d.data())),
  );
  return { sessions, plans };
};

/**
 * Ändert die Bildfelder einer Übung anhand ihres aktuellen Stands. `change`
 * liefert null, wenn die Übung unverändert bleiben soll.
 */
export const changeExercisePictures = (
  id: string,
  change: (current: StoredExercise) => Partial<PictureFields> | null,
): Promise<boolean> => {
  checkMayWrite();
  return runTransaction(db, async (tx) => {
    const ref = doc(db, COLLECTION_NAME, id);
    const snap = await tx.get(ref);
    if (!snap.exists()) return false;
    const changes = change({ ...snap.data(), id });
    if (!changes) return false;
    tx.update(ref, changes);
    return true;
  });
};

// --- Vereine ---

export const subscribeToClubs = (callback: (clubs: Club[]) => void) =>
  onSnapshot(collection(db, CLUBS_COLLECTION), (snapshot) => {
    callback(snapshot.docs.map((d) => ({ id: d.id, name: d.data().name || d.id }))
      .sort((a, b) => Number(b.id === HOME_CLUB_ID) - Number(a.id === HOME_CLUB_ID) || a.name.localeCompare(b.name, 'de')));
  }, (error) => console.error('Vereine nicht lesbar:', error));

export const saveClub = (club: Club): Promise<void> => setDoc(doc(db, CLUBS_COLLECTION, club.id), { name: club.name.trim() }, { merge: true });

const CLUB_DATA = ['teams', 'exercises', 'sessions', 'periodization_plans', 'matchday_plans', 'users'] as const;

/** Alle Daten vom Server, die zu einem Verein gehören. Nur für den Superuser. */
export const loadClubData = async (): Promise<StoredData> => {
  const lists = await Promise.all(CLUB_DATA.map(async (name) =>
    [name, (await getDocsFromServer(collection(db, name))).docs.map((d) => ({ ...d.data(), id: d.id }))]));
  return Object.fromEntries(lists) as StoredData;
};

/**
 * Trägt den Verein ein, sonst ändert sich an den Daten nichts. Die Nutzer kommen zuletzt: Erst dann fragt
 * ihre App nur noch nach dem eigenen Verein, und bis dahin müssen alle Daten zugeordnet sein.
 */
export const assignClubs = async (plan: ReturnType<typeof planClubAssignment>, onProgress?: (done: number, total: number) => void) => {
  const changes = CLUB_DATA.flatMap((name) => plan[name].map((c) => ({ ref: doc(db, name, c.id), data: { clubId: c.clubId } })));
  await updateInBatches(changes, (done) => onProgress?.(done, changes.length));
  return changes.length;
};

/** Macht die Zuordnung rückgängig, in umgekehrter Reihenfolge. */
export const removeClubs = async (data: StoredData, onProgress?: (done: number, total: number) => void) => {
  const changes = [...CLUB_DATA].reverse().flatMap((name) =>
    data[name].filter((r) => r.clubId).map((r) => ({ ref: doc(db, name, r.id), data: { clubId: deleteField() } })));
  await updateInBatches(changes, (done) => onProgress?.(done, changes.length));
  return changes.length;
};

/** Stellt einen Trainer auf einen anderen Verein um, samt der gewählten Daten. Der Trainer selbst kommt zuletzt. */
export const moveToClub = async (uid: string, move: ReturnType<typeof planClubMove>, clubName: string, onProgress?: (done: number, total: number) => void) => {
  const { profile, leaves, ...rows } = move;
  const changes: { ref: DocumentReference; data: UpdateData<DocumentData> }[] = CLUB_DATA.flatMap((name) =>
    name === 'users' ? [] : rows[name].map((c) => ({
      ref: doc(db, name, c.id),
      // Den Kader der Mannschaft sieht danach nur noch dieser Trainer
      data: name === 'teams' ? { clubId: c.clubId, trainerUids: [uid] } : { clubId: c.clubId },
    })));
  leaves.forEach((id) => changes.push({ ref: doc(db, 'teams', id), data: { trainerUids: arrayRemove(uid) } }));
  changes.push({ ref: doc(db, 'users', uid), data: { ...profile, verein: clubName } });
  await updateInBatches(changes, (done) => onProgress?.(done, changes.length));
};

/** Abo, Übungspaket und Laufzeit, für Einzeltrainer auch die nötigen Rechte. `null` entfernt den Eintrag. */
export const savePlan = (uid: string, plan: { [K in 'plan' | 'exercisePackage' | 'planEndsAt' | 'planRequest' | 'role' | 'canSeeAllPeriodizations']?: UserProfile[K] | null }): Promise<void> =>
  updateDoc(doc(db, 'users', uid), Object.fromEntries(Object.entries(plan).map(([k, v]) => [k, v === null ? deleteField() : v])));

/** Probe-Übungen für Kunden, deren Abo abgelaufen ist */
export const setTeasers = (ids: string[], teaser: boolean): Promise<void> =>
  updateInBatches(ids.map((id) => ({ ref: doc(db, COLLECTION_NAME, id), data: { teaser: teaser || deleteField() } })));

/** Übungen einem Paket für Abo-Kunden zuordnen, `null` heißt nur intern. */
export const setExerciseLevels = (ids: string[], level: ExerciseLevel | null): Promise<void> =>
  updateInBatches(ids.map((id) => ({ ref: doc(db, COLLECTION_NAME, id), data: { level: level ?? deleteField() } })));

/** Alle Daten, in denen Konten vorkommen, frisch vom Server. Nur für den Superuser. */
export const loadAccountData = async (): Promise<AccountData> =>
  Object.fromEntries(await Promise.all(ACCOUNT_DATA.map(async (name) =>
    [name, (await getDocsFromServer(collection(db, name))).docs.map((d) => ({ ...d.data(), id: d.id }))]))) as unknown as AccountData;

const fieldChanges = (changes: FieldChange[]) => changes.map((c) => ({
  ref: doc(db, c.name, c.id),
  data: Object.fromEntries(Object.entries(c.data).map(([field, value]) => [field, value === null ? deleteField() : value])),
}));

/** Das Protokoll wird zuerst gespeichert. Auch nach einem Abbruch lässt sich so alles zurücknehmen oder fortsetzen. */
export const transferAccount = async (from: string, entries: TransferEntry[], log: TransferEntry[]): Promise<void> => {
  await updateDoc(doc(db, 'users', from), { transferLog: mergeLog(log, entries) });
  await updateInBatches(fieldChanges(entries.map((e) => ({ name: e.name, id: e.id, data: e.after }))));
};

export const undoTransfer = async (from: string, changes: FieldChange[]): Promise<void> => {
  await updateInBatches(fieldChanges(changes));
  await updateDoc(doc(db, 'users', from), { transferLog: deleteField() });
};
