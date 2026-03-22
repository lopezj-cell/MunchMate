import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  query,
  orderBy,
  where,
  onSnapshot,
  serverTimestamp
} from "firebase/firestore";
import { db } from "./firebase";

const COLLECTION = "menuItems";
const menuRef = collection(db, COLLECTION);

/**
 * Real-time subscribe to all menu items
 */
export function subscribeMenu(callback) {
  try {
    const q = query(menuRef, orderBy("category"));
    return onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(items);
    }, () => {
      /* fallback: no index, just get unsorted */
      const unsub = onSnapshot(menuRef, (snapshot) => {
        const items = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        callback(items);
      });
      return unsub;
    });
  } catch (error) {
    throw new Error("Failed to subscribe to menu.");
  }
}

/**
 * Get all menu items
 */
export async function getMenuItems() {
  try {
    const q = query(menuRef, orderBy("category"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    try {
      const snap = await getDocs(menuRef);
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      throw new Error("Failed to fetch menu items.");
    }
  }
}

/**
 * Get only available menu items
 */
export async function getAvailableItems() {
  try {
    const q = query(menuRef, where("available", "==", true));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    try {
      const snap = await getDocs(menuRef);
      return snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(i => i.available);
    } catch (e) {
      throw new Error("Failed to fetch available items.");
    }
  }
}

/**
 * Add a new menu item
 */
export async function addMenuItem(item) {
  try {
    const docRef = await addDoc(menuRef, {
      name: item.name || "",
      image: item.image || "",
      category: item.category || "Sides",
      price: Number(item.price) || 0,
      stock: Number(item.stock) || 0,
      description: item.description || "",
      available: item.available !== false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return docRef.id;
  } catch (error) {
    throw new Error("Failed to add menu item.");
  }
}

/**
 * Update an existing menu item
 */
export async function updateMenuItem(id, data) {
  try {
    const ref = doc(db, COLLECTION, id);
    await updateDoc(ref, {
      ...data,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    throw new Error("Failed to update menu item.");
  }
}

/**
 * Delete a menu item
 */
export async function deleteMenuItem(id) {
  try {
    await deleteDoc(doc(db, COLLECTION, id));
  } catch (error) {
    throw new Error("Failed to delete menu item.");
  }
}
