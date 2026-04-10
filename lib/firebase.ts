import { initializeApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCm-rVq6JkMlkshsJzXIH4XszgLBhViqxw",
  authDomain: "bungssammlung.firebaseapp.com",
  projectId: "bungssammlung",
  storageBucket: "bungssammlung.firebasestorage.app",
  messagingSenderId: "731947977989",
  appId: "1:731947977989:web:6cae7c8eb59fc454a83b6c",
  measurementId: "G-6MXYT97F84"
};

let app: FirebaseApp | undefined;
let db: Firestore | any;

try {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
} catch (error) {
  console.error("Firebase initialization error:", error);
  // Provide a dummy db object to prevent crashes if firebase fails to load
  db = {} as any;
}

export { db };
