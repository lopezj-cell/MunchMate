import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "firebase/firestore";
import { db } from "./firebase";

const WALLETS = "wallets";
const TRANSACTIONS = "walletTransactions";

/**
 * Get wallet for user, auto-create with ₱500 if missing
 */
export async function getWallet(userId) {
  try {
    const ref = doc(db, WALLETS, userId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() };
    }
    const wallet = {
      balance: 500,
      currency: "PHP",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await setDoc(ref, wallet);
    return { id: userId, ...wallet, balance: 500 };
  } catch (error) {
    throw new Error("Failed to get wallet.");
  }
}

/**
 * Subscribe to wallet changes
 */
export function subscribeWallet(userId, callback) {
  const ref = doc(db, WALLETS, userId);
  return onSnapshot(ref, async (snap) => {
    if (snap.exists()) {
      callback({ id: snap.id, ...snap.data() });
    } else {
      try {
        await setDoc(ref, {
          balance: 500,
          currency: "PHP",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      } catch (_) { /* ignore */ }
      callback({ id: userId, balance: 500, currency: "PHP" });
    }
  });
}

/**
 * Top up wallet
 */
export async function topUpWallet(userId, amount, method = "cash") {
  try {
    const wallet = await getWallet(userId);
    const balanceBefore = wallet.balance || 0;
    const newBalance = balanceBefore + Number(amount);
    const ref = doc(db, WALLETS, userId);
    await updateDoc(ref, { balance: newBalance, updatedAt: serverTimestamp() });
    await addDoc(collection(db, TRANSACTIONS), {
      userId,
      type: "topup",
      amount: Number(amount),
      method,
      balanceBefore,
      balanceAfter: newBalance,
      description: `Top up via ${method}`,
      orderNumber: "",
      createdAt: serverTimestamp()
    });
    return newBalance;
  } catch (error) {
    throw new Error("Failed to top up wallet.");
  }
}

/**
 * Pay from wallet
 */
export async function payFromWallet(userId, amount, orderNumber) {
  try {
    const wallet = await getWallet(userId);
    const balanceBefore = wallet.balance || 0;
    if (balanceBefore < Number(amount)) {
      throw new Error("Insufficient wallet balance.");
    }
    const newBalance = balanceBefore - Number(amount);
    const ref = doc(db, WALLETS, userId);
    await updateDoc(ref, { balance: newBalance, updatedAt: serverTimestamp() });
    await addDoc(collection(db, TRANSACTIONS), {
      userId,
      type: "payment",
      amount: Number(amount),
      method: "wallet",
      balanceBefore,
      balanceAfter: newBalance,
      description: `Payment for order ${orderNumber}`,
      orderNumber,
      createdAt: serverTimestamp()
    });
    return newBalance;
  } catch (error) {
    throw new Error(error.message || "Failed to process wallet payment.");
  }
}

/**
 * Get wallet transactions
 */
export async function getTransactions(userId) {
  try {
    const q = query(
      collection(db, TRANSACTIONS),
      where("userId", "==", userId),
      orderBy("createdAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    try {
      const snap = await getDocs(collection(db, TRANSACTIONS));
      return snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(t => t.userId === userId)
        .sort((a, b) => {
          const at = a.createdAt?.toMillis?.() || 0;
          const bt = b.createdAt?.toMillis?.() || 0;
          return bt - at;
        });
    } catch (e) {
      throw new Error("Failed to get transactions.");
    }
  }
}

/**
 * Subscribe to transactions
 */
export function subscribeTransactions(userId, callback) {
  try {
    const q = query(
      collection(db, TRANSACTIONS),
      where("userId", "==", userId),
      orderBy("createdAt", "desc")
    );
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, () => {
      return onSnapshot(collection(db, TRANSACTIONS), (snap) => {
        const txns = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(t => t.userId === userId);
        callback(txns);
      });
    });
  } catch (error) {
    throw new Error("Failed to subscribe to transactions.");
  }
}
