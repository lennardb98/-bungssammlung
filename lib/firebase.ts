import { initializeApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore,
} from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

let app: FirebaseApp | undefined;
let db: Firestore | any;
let auth: Auth | any;

try {
  app = initializeApp(firebaseConfig);
  try {
    // Daten zusätzlich im Browser (IndexedDB) speichern. Beim nächsten Öffnen
    // erscheinen Übungen, Einheiten und Pläne sofort aus dem lokalen Cache und
    // werden danach im Hintergrund mit dem Server abgeglichen.
    db = initializeFirestore(
      app,
      { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch (cacheError) {
    // z. B. privater Modus ohne IndexedDB: ohne lokalen Cache weitermachen
    console.warn("Firestore-Cache nicht verfügbar, lade ohne Cache:", cacheError);
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
  auth = getAuth(app);
} catch (error) {
  console.error("Firebase initialization error:", error);
  db = {} as any;
  auth = {} as any;
}

export { db, auth };
