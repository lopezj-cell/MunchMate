import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  Timestamp,
  serverTimestamp
} from "firebase/firestore";
import { db } from "./firebase";

const COLLECTION = "activityLogs";
const logsRef = collection(db, COLLECTION);

/**
 * Log an activity
 */
export async function logActivity({ userId, userName, userRole, action, details }) {
  try {
    await addDoc(logsRef, {
      userId: userId || "",
      userName: userName || "",
      userRole: userRole || "",
      action: action || "",
      details: details || "",
      timestamp: serverTimestamp()
    });
  } catch (error) {
    // silently fail for logging
  }
}

/**
 * Get activity logs in a date range
 */
export async function getActivityLogs(startDate, endDate) {
  try {
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    const startTs = Timestamp.fromDate(start);
    const endTs = Timestamp.fromDate(end);

    try {
      const q = query(
        logsRef,
        where("timestamp", ">=", startTs),
        where("timestamp", "<=", endTs),
        orderBy("timestamp", "desc")
      );
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (_) {
      const snap = await getDocs(logsRef);
      return snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(l => {
          const t = l.timestamp?.toDate?.();
          return t && t >= start && t <= end;
        })
        .sort((a, b) => {
          const at = a.timestamp?.toMillis?.() || 0;
          const bt = b.timestamp?.toMillis?.() || 0;
          return bt - at;
        });
    }
  } catch (error) {
    throw new Error("Failed to get activity logs.");
  }
}

/**
 * Get today's activity
 */
export async function getTodayActivity() {
  const today = new Date();
  return getActivityLogs(today, today);
}

/**
 * Get user activity for last N days
 */
export async function getUserActivity(userId, days = 7) {
  try {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days);

    try {
      const startTs = Timestamp.fromDate(start);
      const endTs = Timestamp.fromDate(end);
      const q = query(
        logsRef,
        where("userId", "==", userId),
        where("timestamp", ">=", startTs),
        orderBy("timestamp", "desc")
      );
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (_) {
      const snap = await getDocs(logsRef);
      return snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(l => {
          if (l.userId !== userId) return false;
          const t = l.timestamp?.toDate?.();
          return t && t >= start && t <= end;
        })
        .sort((a, b) => {
          const at = a.timestamp?.toMillis?.() || 0;
          const bt = b.timestamp?.toMillis?.() || 0;
          return bt - at;
        });
    }
  } catch (error) {
    throw new Error("Failed to get user activity.");
  }
}
