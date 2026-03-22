import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  orderBy,
  where,
  onSnapshot,
  writeBatch
} from "firebase/firestore";
import { db } from "./firebase";

const COLLECTION = "menuItems";
const menuRef = collection(db, COLLECTION);

/**
 * Real-time subscribe to stock data
 */
export function subscribeStock(callback) {
  try {
    const q = query(menuRef, orderBy("name"));
    return onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(d => ({
        id: d.id,
        name: d.data().name,
        category: d.data().category,
        stock: d.data().stock || 0,
        available: d.data().available !== false,
        image: d.data().image || "",
        price: d.data().price || 0
      }));
      callback(items);
    }, () => {
      return onSnapshot(menuRef, (snapshot) => {
        const items = snapshot.docs.map(d => ({
          id: d.id,
          name: d.data().name,
          category: d.data().category,
          stock: d.data().stock || 0,
          available: d.data().available !== false,
          image: d.data().image || "",
          price: d.data().price || 0
        }));
        items.sort((a, b) => a.name.localeCompare(b.name));
        callback(items);
      });
    });
  } catch (error) {
    throw new Error("Failed to subscribe to stock.");
  }
}

/**
 * Get all stock data
 */
export async function getAllStock() {
  try {
    const q = query(menuRef, orderBy("name"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({
      id: d.id,
      name: d.data().name,
      category: d.data().category,
      stock: d.data().stock || 0,
      available: d.data().available !== false,
      image: d.data().image || ""
    }));
  } catch (error) {
    try {
      const snap = await getDocs(menuRef);
      return snap.docs.map(d => ({
        id: d.id,
        name: d.data().name,
        category: d.data().category,
        stock: d.data().stock || 0,
        available: d.data().available !== false,
        image: d.data().image || ""
      })).sort((a, b) => a.name.localeCompare(b.name));
    } catch (e) {
      throw new Error("Failed to get stock.");
    }
  }
}

/**
 * Restock item by adding quantity
 */
export async function restock(itemId, quantity) {
  try {
    const ref = doc(db, COLLECTION, itemId);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error("Item not found.");
    const currentStock = snap.data().stock || 0;
    const newStock = currentStock + Number(quantity);
    await updateDoc(ref, { stock: newStock, available: true });
    return newStock;
  } catch (error) {
    throw new Error(error.message || "Failed to restock item.");
  }
}

/**
 * Set stock to a specific number
 */
export async function setStock(itemId, quantity) {
  try {
    const ref = doc(db, COLLECTION, itemId);
    const qty = Number(quantity);
    await updateDoc(ref, { stock: qty, available: qty > 0 });
    return qty;
  } catch (error) {
    throw new Error("Failed to set stock.");
  }
}

/**
 * Get items with low stock
 */
export async function getLowStock() {
  try {
    const q = query(menuRef, where("stock", "<=", 10));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    try {
      const snap = await getDocs(menuRef);
      return snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(i => (i.stock || 0) <= 10);
    } catch (e) {
      throw new Error("Failed to get low stock items.");
    }
  }
}

/**
 * Deduct stock for each item in an order using a batch write
 */
export async function deductOrderItems(items) {
  try {
    const batch = writeBatch(db);
    for (const item of items) {
      const ref = doc(db, COLLECTION, item.menuItemId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const currentStock = snap.data().stock || 0;
        const newStock = Math.max(0, currentStock - (Number(item.quantity) || 1));
        batch.update(ref, { stock: newStock, available: newStock > 0 });
      }
    }
    await batch.commit();
  } catch (error) {
    throw new Error("Failed to deduct stock.");
  }
}
