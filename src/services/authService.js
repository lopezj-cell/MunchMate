import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile
} from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";
import { logActivity } from "./activityService";

/**
 * Map Firebase auth error codes to friendly messages
 */
function mapAuthError(code) {
  const map = {
    "auth/user-not-found": "No account found with this email.",
    "auth/wrong-password": "Incorrect password. Please try again.",
    "auth/invalid-credential": "Invalid email or password.",
    "auth/email-already-in-use": "This email is already registered.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
    "auth/network-request-failed": "Network error. Check your connection."
  };
  return map[code] || "An unexpected error occurred. Please try again.";
}

/**
 * Login with email and password, returns { user, role }
 */
export async function login(email, password) {
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const role = await getUserRole(cred.user.uid);
    try {
      await logActivity({
        userId: cred.user.uid,
        userName: cred.user.displayName || email,
        userRole: role,
        action: "login",
        details: `User logged in`
      });
    } catch (_) { /* ignore logging errors */ }
    return { user: cred.user, role };
  } catch (error) {
    throw new Error(mapAuthError(error.code));
  }
}

/**
 * Register a new customer account
 */
export async function register(email, password, displayName) {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    await setDoc(doc(db, "users", cred.user.uid), {
      email,
      displayName,
      role: "customer",
      createdAt: serverTimestamp()
    });
    try {
      await logActivity({
        userId: cred.user.uid,
        userName: displayName,
        userRole: "customer",
        action: "register",
        details: `New customer registered`
      });
    } catch (_) { /* ignore */ }
    return { user: cred.user, role: "customer" };
  } catch (error) {
    throw new Error(mapAuthError(error.code));
  }
}

/**
 * Sign out current user
 */
export async function logout() {
  try {
    const user = auth.currentUser;
    if (user) {
      const role = await getUserRole(user.uid);
      try {
        await logActivity({
          userId: user.uid,
          userName: user.displayName || user.email,
          userRole: role,
          action: "logout",
          details: `User logged out`
        });
      } catch (_) { /* ignore */ }
    }
    await signOut(auth);
  } catch (error) {
    throw new Error("Failed to log out.");
  }
}

/**
 * Extract a friendly error message from a thrown error
 */
export function getAuthError(err) {
  return err?.message || "An unexpected error occurred.";
}

/**
 * Get user role from Firestore
 */
export async function getUserRole(uid) {
  try {
    const snap = await getDoc(doc(db, "users", uid));
    if (snap.exists()) {
      return snap.data().role || "customer";
    }
    return "customer";
  } catch (error) {
    return "customer";
  }
}
