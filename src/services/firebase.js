import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCyY9B_wdOI9NSdGn_JFZyCbpRU-5PMXmQ",
  authDomain: "canteenmanagementsystemdb.firebaseapp.com",
  projectId: "canteenmanagementsystemdb",
  storageBucket: "canteenmanagementsystemdb.firebasestorage.app",
  messagingSenderId: "10463457611",
  appId: "1:10463457611:web:21ae003e0c45addcdaf8ce",
  measurementId: "G-T0MZB6KL6T"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export default app;
