import {
  collection,
  getDocs,
  orderBy,
  query,
  where
} from "firebase/firestore";
import { db } from "./firebase-config.js";

/**
 * Builds a day's date range for Firestore filtering.
 */
function getDateRange(selectedDate = new Date()) {
  const baseDate = selectedDate instanceof Date ? selectedDate : new Date(selectedDate);
  const start = new Date(baseDate);
  const end = new Date(baseDate);

  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);

  return { start, end };
}

/**
 * Gets daily sales information for a specific date.
 */
export async function getDailySales(selectedDate = new Date()) {
  try {
    const { start, end } = getDateRange(selectedDate);

    const q = query(
      collection(db, "orders"),
      where("createdAt", ">=", start),
      where("createdAt", "<=", end),
      orderBy("createdAt", "desc")
    );

    const snapshot = await getDocs(q);
    const orders = snapshot.docs.map((orderDoc) => ({
      id: orderDoc.id,
      ...orderDoc.data()
    }));

    const completedOrders = orders.filter((order) => order.status === "completed");
    const totalRevenue = completedOrders.reduce(
      (sum, order) => sum + Number(order.totalPrice || 0),
      0
    );

    return {
      orders,
      completedOrders,
      totalOrders: orders.length,
      totalRevenue
    };
  } catch (error) {
    console.error("Failed to get daily sales:", error);
    throw error;
  }
}

/**
 * Computes best-selling items from completed orders for a specific date.
 */
export async function getBestSellers(selectedDate = new Date()) {
  try {
    const { completedOrders } = await getDailySales(selectedDate);
    const itemMap = new Map();

    completedOrders.forEach((order) => {
      (order.items || []).forEach((item) => {
        const existing = itemMap.get(item.name) || { name: item.name, quantity: 0 };
        existing.quantity += Number(item.quantity || 0);
        itemMap.set(item.name, existing);
      });
    });

    return Array.from(itemMap.values()).sort((a, b) => b.quantity - a.quantity);
  } catch (error) {
    console.error("Failed to get best sellers:", error);
    throw error;
  }
}
