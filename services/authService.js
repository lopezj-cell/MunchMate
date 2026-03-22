import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase-config.js";

/**
 * Logs in a user using email and password, then returns
 * the authenticated Firebase user plus the Firestore profile.
 */
export async function login(email, password) {
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const userRef = doc(db, "users", credential.user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      throw new Error("User profile not found in Firestore.");
    }

    return {
      user: credential.user,
      profile: userSnap.data()
    };
  } catch (error) {
    console.error("Login failed:", error);
    throw error;
  }
}

/**
 * Registers a new customer account and creates the Firestore user profile.
 */
export async function register(username, email, password) {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);

    await updateProfile(credential.user, {
      displayName: username
    });

    await setDoc(doc(db, "users", credential.user.uid), {
      username,
      email,
      role: "customer",
      createdAt: serverTimestamp()
    });

    return {
      user: credential.user,
      profile: {
        username,
        email,
        role: "customer"
      }
    };
  } catch (error) {
    console.error("Registration failed:", error);
    throw error;
  }
}

/**
 * Logs out the currently authenticated user.
 */
export async function logout() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Logout failed:", error);
    throw error;
  }
}

/**
 * Returns the currently authenticated Firebase user.
 */
export async function getCurrentUser() {
  try {
    return auth.currentUser;
  } catch (error) {
    console.error("Failed to get current user:", error);
    throw error;
  }
}

/**
 * Reads the current user's role from Firestore.
 */
export async function getUserRole(uid) {
  try {
    const userSnap = await getDoc(doc(db, "users", uid));

    if (!userSnap.exists()) {
      return null;
    }

    return userSnap.data().role ?? null;
  } catch (error) {
    console.error("Failed to get user role:", error);
    throw error;
  }
}
