import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Env values may arrive with surrounding whitespace or pasted quotes.
const cleanEnv = (value) =>
  String(value ?? "")
    .trim()
    .replace(/^['"]+|['"]+$/g, "")
    .trim();

// Environment variables වලින් keys ටික කියවීම (Vite වලදී)
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: cleanEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID),
};

// Firebase Initialize කිරීම
export const app = initializeApp(firebaseConfig);

// ඇප් එක පුරාම පාවිච්චි කරන්න export කිරීම
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);