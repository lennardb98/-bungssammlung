import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCm-rVq6JkMlkshsJzXIH4XszgLBhViqxw",
  authDomain: "bungssammlung.firebaseapp.com",
  projectId: "bungssammlung",
  storageBucket: "bungssammlung.firebasestorage.app",
  messagingSenderId: "731947977989",
  appId: "1:731947977989:web:6cae7c8eb59fc454a83b6c",
  measurementId: "G-6MXYT97F84"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
