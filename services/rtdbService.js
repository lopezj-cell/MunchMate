import { push, ref, set, update } from "firebase/database";
import { rtdb } from "./firebase-config.js";

/**
 * Mirrors a Firestore order into Realtime Database for live tracking.
 */
export async function syncOrderToRTDB(orderId, orderData) {
  try {
    const orderRef = ref(rtdb, `active_orders/${orderId}`);

    await set(orderRef, {
      customerName: orderData.customerName,
      totalPrice: Number(orderData.totalPrice || 0),
      status: orderData.status || "pending",
      updatedAt: Date.now()
    });
  } catch (error) {
    console.error("Failed to sync order to RTDB:", error);
    throw error;
  }
}

/**
 * Updates the live order status in Realtime Database.
 */
export async function updateOrderStatusRTDB(orderId, status) {
  try {
    const orderRef = ref(rtdb, `active_orders/${orderId}`);

    await update(orderRef, {
      status,
      updatedAt: Date.now()
    });
  } catch (error) {
    console.error("Failed to update order status in RTDB:", error);
    throw error;
  }
}

/**
 * Pushes a notification record into Realtime Database.
 */
export async function pushNotification({ message, type }) {
  try {
    const notificationsRef = ref(rtdb, "notifications");
    const newNotificationRef = push(notificationsRef);

    await set(newNotificationRef, {
      message,
      type,
      createdAt: Date.now()
    });

    return newNotificationRef.key;
  } catch (error) {
    console.error("Failed to push notification:", error);
    throw error;
  }
}
