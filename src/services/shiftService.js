import {
  collection,
  addDoc,
  updateDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  onSnapshot,
  serverTimestamp
} from "firebase/firestore";
import { db } from "./firebase";

const COLLECTION = "shifts";
const shiftsRef = collection(db, COLLECTION);

/**
 * Clock in a cashier
 */
export async function clockIn(user) {
  try {
    const existing = await getActiveShift(user.uid);
    if (existing) return existing.id;

    const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
    const docRef = await addDoc(shiftsRef, {
      userId: user.uid,
      userName: user.displayName || user.email,
      userEmail: user.email,
      role: "cashier",
      clockIn: serverTimestamp(),
      clockOut: null,
      status: "active",
      ordersProcessed: 0,
      totalSales: 0,
      date: today,
      notes: ""
    });
    return docRef.id;
  } catch (error) {
    throw new Error("Failed to clock in.");
  }
}

/**
 * Clock out a shift
 */
export async function clockOut(shiftId, notes = "") {
  try {
    const ref = doc(db, COLLECTION, shiftId);
    await updateDoc(ref, {
      clockOut: serverTimestamp(),
      status: "completed",
      notes
    });
  } catch (error) {
    throw new Error("Failed to clock out.");
  }
}

/**
 * Get active shift for a user
 */
export async function getActiveShift(userId) {
  try {
    const today = new Date().toLocaleDateString("en-CA");
    const q = query(
      shiftsRef,
      where("userId", "==", userId),
      where("date", "==", today),
      where("status", "==", "active")
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return { id: snap.docs[0].id, ...snap.docs[0].data() };
    }
    return null;
  } catch (error) {
    try {
      const snap = await getDocs(shiftsRef);
      const today = new Date().toLocaleDateString("en-CA");
      const match = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .find(s => s.userId === userId && s.date === today && s.status === "active");
      return match || null;
    } catch (e) {
      return null;
    }
  }
}

/**
 * Update shift stats after an order
 */
export async function updateShiftStats(shiftId, orderTotal) {
  try {
    const ref = doc(db, COLLECTION, shiftId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    await updateDoc(ref, {
      ordersProcessed: (data.ordersProcessed || 0) + 1,
      totalSales: (data.totalSales || 0) + Number(orderTotal)
    });
  } catch (error) {
    throw new Error("Failed to update shift stats.");
  }
}

/**
 * Subscribe to the active shift for a user in real-time
 */
export function subscribeActiveShift(userId, callback) {
  const today = new Date().toLocaleDateString("en-CA");
  const q = query(
    shiftsRef,
    where("userId", "==", userId),
    where("date", "==", today),
    where("status", "==", "active")
  );
  return onSnapshot(q, (snap) => {
    if (!snap.empty) {
      callback({ id: snap.docs[0].id, ...snap.docs[0].data() });
    } else {
      callback(null);
    }
  });
}

/**
 * Subscribe to all shifts (admin view)
 */
export function subscribeShifts(callback) {
  return onSnapshot(shiftsRef, (snapshot) => {
    const shifts = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    shifts.sort((a, b) => {
      const at = a.clockIn?.toMillis?.() || 0;
      const bt = b.clockIn?.toMillis?.() || 0;
      return bt - at;
    });
    callback(shifts);
  });
}

/**
 * Force clock out (admin)
 */
export async function forceClockOut(shiftId, adminNote = "") {
  try {
    const ref = doc(db, COLLECTION, shiftId);
    await updateDoc(ref, {
      clockOut: serverTimestamp(),
      status: "completed",
      notes: `[Admin] ${adminNote}`
    });
  } catch (error) {
    throw new Error("Failed to force clock out.");
  }
}
