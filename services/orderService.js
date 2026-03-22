import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where
} from "firebase/firestore";
import { auth, db } from "./firebase-config.js";
import { deductStock } from "./stockService.js";
import { pushNotification, syncOrderToRTDB, updateOrderStatusRTDB } from "./rtdbService.js";

/**
 * Creates a new order, deducts stock, and mirrors it to Realtime Database.
 */
export async function placeOrder({ customerName, customerId, items, totalPrice, createdBy }) {
  try {
    const orderPayload = {
      customerName,
      customerId,
      items,
      totalPrice: Number(totalPrice),
      status: "pending",
      createdBy: createdBy || auth.currentUser?.uid || customerId,
      createdAt: serverTimestamp()
    };

    const orderRef = await addDoc(collection(db, "orders"), orderPayload);

    for (const item of items) {
      await deductStock(item.menuItemId, item.quantity);
    }

    await syncOrderToRTDB(orderRef.id, {
      customerName,
      totalPrice: Number(totalPrice),
      status: "pending"
    });

    await pushNotification({
      message: `New order placed by ${customerName}`,
      type: "new_order"
    });

    return {
      id: orderRef.id,
      ...orderPayload
    };
  } catch (error) {
    console.error("Failed to place order:", error);
    throw error;
  }
}

/**
 * Subscribes to all orders in real time.
 * Optionally filters by status.
 */
export async function getOrders(callback, status = "all") {
  try {
    const ordersCollection = collection(db, "orders");
    const constraints =
      status && status !== "all"
        ? [where("status", "==", status), orderBy("createdAt", "desc")]
        : [orderBy("createdAt", "desc")];

    const q = query(ordersCollection, ...constraints);

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const orders = snapshot.docs.map((orderDoc) => ({
        id: orderDoc.id,
        ...orderDoc.data()
      }));

      callback(orders);
    });

    return unsubscribe;
  } catch (error) {
    console.error("Failed to get orders:", error);
    throw error;
  }
}

/**
 * Subscribes to the current customer's own orders in real time.
 */
export async function getMyOrders(customerId, callback) {
  try {
    const q = query(
      collection(db, "orders"),
      where("customerId", "==", customerId),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const orders = snapshot.docs.map((orderDoc) => ({
        id: orderDoc.id,
        ...orderDoc.data()
      }));

      callback(orders);
    });

    return unsubscribe;
  } catch (error) {
    console.error("Failed to get customer orders:", error);
    throw error;
  }
}

/**
 * Updates order status in Firestore and Realtime Database.
 */
export async function updateOrderStatus(orderId, status) {
  try {
    await updateDoc(doc(db, "orders", orderId), { status });
    await updateOrderStatusRTDB(orderId, status);

    if (status === "ready") {
      const orderSnap = await getDoc(doc(db, "orders", orderId));
      const orderData = orderSnap.data();

      if (orderData) {
        await pushNotification({
          message: `Order for ${orderData.customerName} is ready for pickup`,
          type: "order_ready"
        });
      }
    }
  } catch (error) {
    console.error("Failed to update order status:", error);
    throw error;
  }
}

/**
 * Deletes an order document from Firestore.
 */
export async function deleteOrder(orderId) {
  try {
    await deleteDoc(doc(db, "orders", orderId));
  } catch (error) {
    console.error("Failed to delete order:", error);
    throw error;
  }
}
