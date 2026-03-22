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
  serverTimestamp,
  Timestamp
} from "firebase/firestore";
import { db } from "./firebase";

const COLLECTION = "orders";
const ordersRef = collection(db, COLLECTION);

/**
 * Generate unique order number
 */
function generateOrderNumber() {
  return "ORD-" + Date.now().toString(36).toUpperCase();
}

/**
 * Place a new order
 */
export async function placeOrder(orderData) {
  try {
    const orderNumber = generateOrderNumber();
    const items = (orderData.items || []).map(item => ({
      menuItemId: item.menuItemId || "",
      name: item.name || "",
      price: Number(item.price) || 0,
      quantity: Number(item.quantity) || 1,
      image: item.image || ""
    }));
    const totalAmount = items.reduce((sum, i) => sum + (i.price * i.quantity), 0) || Number(orderData.totalAmount) || 0;

    const order = {
      orderNumber,
      items,
      totalAmount,
      status: "pending",
      customerId: orderData.customerId || "",
      customerName: orderData.customerName || "Walk-in",
      paymentMethod: orderData.paymentMethod || "cash",
      orderType: orderData.orderType || "pos",
      notes: orderData.notes || "",
      cashierId: orderData.cashierId || "",
      cashierName: orderData.cashierName || "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const docRef = await addDoc(ordersRef, order);
    return { id: docRef.id, orderNumber, ...order };
  } catch (error) {
    throw new Error("Failed to place order.");
  }
}

/**
 * Real-time subscribe to all orders
 */
export function subscribeOrders(callback) {
  try {
    const q = query(ordersRef, orderBy("createdAt", "desc"));
    return onSnapshot(q, (snapshot) => {
      const orders = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(orders);
    }, () => {
      return onSnapshot(ordersRef, (snapshot) => {
        const orders = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        orders.sort((a, b) => {
          const at = a.createdAt?.toMillis?.() || 0;
          const bt = b.createdAt?.toMillis?.() || 0;
          return bt - at;
        });
        callback(orders);
      });
    });
  } catch (error) {
    throw new Error("Failed to subscribe to orders.");
  }
}

/**
 * Get all orders
 */
export async function getAllOrders() {
  try {
    const q = query(ordersRef, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    try {
      const snap = await getDocs(ordersRef);
      const orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      orders.sort((a, b) => {
        const at = a.createdAt?.toMillis?.() || 0;
        const bt = b.createdAt?.toMillis?.() || 0;
        return bt - at;
      });
      return orders;
    } catch (e) {
      throw new Error("Failed to fetch orders.");
    }
  }
}

/**
 * Get orders by customer ID
 */
export async function getOrdersByCustomer(customerId) {
  try {
    const q = query(ordersRef, where("customerId", "==", customerId), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    try {
      const snap = await getDocs(ordersRef);
      return snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(o => o.customerId === customerId)
        .sort((a, b) => {
          const at = a.createdAt?.toMillis?.() || 0;
          const bt = b.createdAt?.toMillis?.() || 0;
          return bt - at;
        });
    } catch (e) {
      throw new Error("Failed to fetch customer orders.");
    }
  }
}

/**
 * Get orders by status
 */
export async function getOrdersByStatus(status) {
  try {
    const q = query(ordersRef, where("status", "==", status), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    try {
      const snap = await getDocs(ordersRef);
      return snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(o => o.status === status)
        .sort((a, b) => {
          const at = a.createdAt?.toMillis?.() || 0;
          const bt = b.createdAt?.toMillis?.() || 0;
          return bt - at;
        });
    } catch (e) {
      throw new Error("Failed to fetch orders by status.");
    }
  }
}

/**
 * Get today's orders
 */
export async function getTodaysOrders() {
  try {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(start.getTime() + 86400000);
    const startTs = Timestamp.fromDate(start);
    const endTs = Timestamp.fromDate(end);

    const q = query(ordersRef, where("createdAt", ">=", startTs), where("createdAt", "<", endTs));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    try {
      const snap = await getDocs(ordersRef);
      const today = new Date().toDateString();
      return snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(o => {
          const t = o.createdAt?.toDate?.();
          return t && t.toDateString() === today;
        });
    } catch (e) {
      throw new Error("Failed to fetch today's orders.");
    }
  }
}

/**
 * Update order status
 */
export async function updateOrderStatus(orderId, status) {
  try {
    const ref = doc(db, COLLECTION, orderId);
    await updateDoc(ref, { status, updatedAt: serverTimestamp() });
  } catch (error) {
    throw new Error("Failed to update order status.");
  }
}

/**
 * Delete an order
 */
export async function deleteOrder(orderId) {
  try {
    await deleteDoc(doc(db, COLLECTION, orderId));
  } catch (error) {
    throw new Error("Failed to delete order.");
  }
}
