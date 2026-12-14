/* Firebase, created on first use. Talks to the local emulators when VITE_USE_EMULATOR is true or no real
   config is present (project "demo-daira": no real project, no billing). The emulators are reached at the
   page's own hostname, so a phone on the same Wi-Fi that opens http://<laptop-ip>:5173 works too. */
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, deleteUser, getAuth, onAuthStateChanged, signInAnonymously, signOut } from 'firebase/auth';
import {
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
} from 'firebase/firestore';

const env = import.meta.env;
export const USE_EMULATOR = env.VITE_USE_EMULATOR === 'true' || !env.VITE_FIREBASE_API_KEY;

const config = USE_EMULATOR
  ? { apiKey: 'demo-key', authDomain: 'demo-daira.firebaseapp.com', projectId: 'demo-daira', appId: 'demo-app' }
  : {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    };

let instance = null;

export function fb() {
  if (instance) return instance;
  const app = initializeApp(config);
  const auth = getAuth(app);
  /* Cached on the device: pages open from cache on slow networks, and writes made offline are sent later. */
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (USE_EMULATOR) {
    const host = window.location.hostname || 'localhost';
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
  }
  instance = { app, auth, db };
  return instance;
}

/* Resolves with the signed-in user (or null) once Firebase has restored the session from this device. */
export function authReady() {
  const { auth } = fb();
  return new Promise((resolve) => {
    const stop = onAuthStateChanged(auth, (user) => { stop(); resolve(user); });
  });
}

/* The anonymous account for this device, created on first use. */
export async function ensureSignedIn() {
  const { auth } = fb();
  const current = (await authReady()) || auth.currentUser;
  if (current) return current;
  const cred = await signInAnonymously(auth);
  return cred.user;
}

/* "Delete my data", last steps: the anonymous account, then the copy of Firestore kept on this device.
   An account that cannot be deleted (Firebase may ask for a recent sign-in, impossible for an anonymous
   one) is signed out instead: its data is already gone. */
export async function forgetDevice() {
  if (!instance) return;
  const { auth, db } = instance;
  instance = null;
  try {
    if (auth.currentUser) await deleteUser(auth.currentUser);
  } catch {
    await signOut(auth).catch(() => {});
  }
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch { /* another Daira tab still uses the cache, so it cannot be cleared now; the server copy is gone */ }
}
