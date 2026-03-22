import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where
} from "firebase/firestore";
import { db } from "./firebase-config.js";
import { pushNotification } from "./rtdbService.js";

/**
 * Deducts stock from a menu item after an order is placed.
 */
export async function deductStock(menuItemId, quantity) {
  try {
    const itemRef = doc(db, "menu_items", menuItemId);
    const itemSnap = await getDoc(itemRef);

    if (!itemSnap.exists()) {
      throw new Error("Menu item not found.");
    }

    const itemData = itemSnap.data();
    const currentStock = Number(itemData.stock || 0);
    const nextStock = currentStock - Number(quantity);

    if (nextStock < 0) {
      throw new Error(`Not enough stock for ${itemData.name}.`);
    }

    await updateDoc(itemRef, {
      stock: nextStock
    });

    if (nextStock < 5) {
      await pushNotification({
        message: `Low stock alert: ${itemData.name} only has ${nextStock} left.`,
        type: "low_stock"
      });
    }

    return nextStock;
  } catch (error) {
    console.error("Failed to deduct stock:", error);
    throw error;
  }
}

/**
 * Increases stock for a selected menu item.
 */
export async function restockItem(menuItemId, quantityToAdd) {
  try {
    const itemRef = doc(db, "menu_items", menuItemId);
    const itemSnap = await getDoc(itemRef);

    if (!itemSnap.exists()) {
      throw new Error("Menu item not found.");
    }

    const itemData = itemSnap.data();
    const updatedStock = Number(itemData.stock || 0) + Number(quantityToAdd);

    await updateDoc(itemRef, {
      stock: updatedStock
    });

    return updatedStock;
  } catch (error) {
    console.error("Failed to restock item:", error);
    throw error;
  }
}

/**
 * Returns all low-stock items where stock is below 5.
 */
export async function getLowStockItems() {
  try {
    const q = query(collection(db, "menu_items"), where("stock", "<", 5));
    const snapshot = await getDocs(q);

    return snapshot.docs.map((itemDoc) => ({
      id: itemDoc.id,
      ...itemDoc.data()
    }));
  } catch (error) {
    console.error("Failed to get low stock items:", error);
    throw error;
  }
}
