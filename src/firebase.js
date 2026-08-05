import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, getFirestore, memoryLocalCache } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCVfW3vb-oJeArza8Ey_mp_TjIMBV-Gmtg",
  authDomain: "kanoraid-studio.firebaseapp.com",
  projectId: "kanoraid-studio",
  storageBucket: "kanoraid-studio.firebasestorage.app",
  messagingSenderId: "727194214625",
  appId: "1:727194214625:web:ea0c8e42704a90981297a0"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

let db;
try {
  db = initializeFirestore(app, { localCache: memoryLocalCache() });
} catch (e) {
  db = getFirestore(app);
}
export { db };
