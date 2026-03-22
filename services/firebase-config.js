import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyCyY9B_wdOI9NSdGn_JFZyCbpRU-5PMXmQ",
  authDomain: "canteenmanagementsystemdb.firebaseapp.com",
  projectId: "canteenmanagementsystemdb",
  storageBucket: "canteenmanagementsystemdb.firebasestorage.app",
  messagingSenderId: "10463457611",
  appId: "1:10463457611:web:21ae003e0c45addcdaf8ce",
  measurementId: "G-T0HZB6KL6T"
};

const app = initializeApp(firebaseConfig);

export const analytics = getAnalytics(app);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const rtdb = getDatabase(
  app,
  "https://canteenmanagementsystemdb-default-rtdb.asia-southeast1.firebasedatabase.app/"
);

export default app;
