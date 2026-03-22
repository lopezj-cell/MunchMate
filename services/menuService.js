import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc
} from "firebase/firestore";
import { db } from "./firebase-config.js";

const menuCollection = collection(db, "menu_items");

/**
 * Subscribes to menu items in real time.
 * Returns the unsubscribe function from Firestore.
 */
export async function getMenuItems(callback) {
  try {
    const q = query(menuCollection, orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map((itemDoc) => ({
        id: itemDoc.id,
        ...itemDoc.data()
      }));

      callback(items);
    });

    return unsubscribe;
  } catch (error) {
    console.error("Failed to fetch menu items:", error);
    throw error;
  }
}

/**
 * Adds a new menu item document.
 */
export async function addMenuItem(itemData) {
  try {
    const payload = {
      name: itemData.name,
      category: itemData.category,
      price: Number(itemData.price),
      stock: Number(itemData.stock),
      isAvailable: Boolean(itemData.isAvailable),
      createdAt: serverTimestamp()
    };

    const docRef = await addDoc(menuCollection, payload);
    return docRef;
  } catch (error) {
    console.error("Failed to add menu item:", error);
    throw error;
  }
}

/**
 * Updates an existing menu item document.
 */
export async function updateMenuItem(id, updates) {
  try {
    const menuItemRef = doc(db, "menu_items", id);

    await updateDoc(menuItemRef, {
      ...updates,
      price: updates.price !== undefined ? Number(updates.price) : updates.price,
      stock: updates.stock !== undefined ? Number(updates.stock) : updates.stock
    });
  } catch (error) {
    console.error("Failed to update menu item:", error);
    throw error;
  }
}

/**
 * Deletes a menu item document.
 */
export async function deleteMenuItem(id) {
  try {
    await deleteDoc(doc(db, "menu_items", id));
  } catch (error) {
    console.error("Failed to delete menu item:", error);
    throw error;
  }
}
