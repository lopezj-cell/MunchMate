import {
  collection,
  getDocs,
  query,
  where,
  Timestamp
} from "firebase/firestore";
import { db } from "./firebase";

const ORDERS = "orders";

/**
 * Get daily sales summary for a given date
 */
export async function getDailySales(date) {
  try {
    const d = new Date(date);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const end = new Date(start.getTime() + 86400000);
    const startTs = Timestamp.fromDate(start);
    const endTs = Timestamp.fromDate(end);

    let orders;
    try {
      const q = query(
        collection(db, ORDERS),
        where("createdAt", ">=", startTs),
        where("createdAt", "<", endTs)
      );
      const snap = await getDocs(q);
      orders = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (_) {
      const snap = await getDocs(collection(db, ORDERS));
      const dayStr = start.toDateString();
      orders = snap.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(o => {
          const t = o.createdAt?.toDate?.();
          return t && t.toDateString() === dayStr;
        });
    }

    const completedOrders = orders.filter(o => o.status === "completed");
    const cancelledOrders = orders.filter(o => o.status === "cancelled");
    const totalRevenue = completedOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const averageOrderValue = completedOrders.length > 0 ? totalRevenue / completedOrders.length : 0;

    return {
      totalOrders: orders.length,
      completedOrders: completedOrders.length,
      cancelledOrders: cancelledOrders.length,
      totalRevenue,
      averageOrderValue,
      orders
    };
  } catch (error) {
    throw new Error("Failed to get daily sales.");
  }
}

/**
 * Get sales in a date range
 */
export async function getSalesRange(startDate, endDate) {
  try {
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    const startTs = Timestamp.fromDate(start);
    const endTs = Timestamp.fromDate(end);

    let orders;
    try {
      const q = query(
        collection(db, ORDERS),
        where("createdAt", ">=", startTs),
        where("createdAt", "<=", endTs)
      );
      const snap = await getDocs(q);
      orders = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (_) {
      const snap = await getDocs(collection(db, ORDERS));
      orders = snap.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(o => {
          const t = o.createdAt?.toDate?.();
          return t && t >= start && t <= end;
        });
    }

    return orders;
  } catch (error) {
    throw new Error("Failed to get sales range.");
  }
}

/**
 * Get best selling items
 */
export async function getBestSellers(limit = 5) {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const startTs = Timestamp.fromDate(thirtyDaysAgo);

    let orders;
    try {
      const q = query(
        collection(db, ORDERS),
        where("createdAt", ">=", startTs)
      );
      const snap = await getDocs(q);
      orders = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (_) {
      const snap = await getDocs(collection(db, ORDERS));
      orders = snap.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(o => {
          const t = o.createdAt?.toDate?.();
          return t && t >= thirtyDaysAgo;
        });
    }

    const completedOrders = orders.filter(o => o.status === "completed");
    const itemMap = {};
    completedOrders.forEach(order => {
      (order.items || []).forEach(item => {
        const key = item.name || item.menuItemId;
        if (!itemMap[key]) {
          itemMap[key] = { name: key, image: item.image || "", quantity: 0, revenue: 0 };
        }
        itemMap[key].quantity += Number(item.quantity) || 1;
        itemMap[key].revenue += (Number(item.price) || 0) * (Number(item.quantity) || 1);
      });
    });

    return Object.values(itemMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, limit);
  } catch (error) {
    throw new Error("Failed to get best sellers.");
  }
}

/**
 * Get order status distribution
 */
export async function getStatusDistribution() {
  try {
    const snap = await getDocs(collection(db, ORDERS));
    const dist = { pending: 0, preparing: 0, ready: 0, completed: 0, cancelled: 0 };
    snap.docs.forEach(doc => {
      const s = doc.data().status;
      if (dist[s] !== undefined) dist[s]++;
    });
    return dist;
  } catch (error) {
    throw new Error("Failed to get status distribution.");
  }
}

/**
 * Export orders to CSV
 */
export function exportOrdersCSV(orders, filename = "orders_export.csv") {
  try {
    const headers = ["Order#", "Customer", "Items", "Total(₱)", "Payment", "Status", "Cashier", "Type", "Date"];
    const rows = orders.map(o => {
      const itemsStr = (o.items || []).map(i => `${i.name} x${i.quantity}`).join("; ");
      const date = o.createdAt?.toDate?.()
        ? o.createdAt.toDate().toLocaleDateString("en-PH")
        : "N/A";
      return [
        o.orderNumber || "",
        o.customerName || "",
        `"${itemsStr}"`,
        o.totalAmount || 0,
        o.paymentMethod || "",
        o.status || "",
        o.cashierName || "",
        o.orderType || "",
        date
      ].join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  } catch (error) {
    throw new Error("Failed to export CSV.");
  }
}

/**
 * Export a summary report (stats + best sellers + status distribution) to CSV
 */
export function exportSummaryCSV(stats, bestSellers = [], statusDist = {}, dateRange = "", filename = "summary_export.csv") {
  try {
    const lines = [];
    lines.push(`MunchMate Summary Report`);
    lines.push(`Date Range: ${dateRange}`);
    lines.push(``);
    lines.push(`Sales Summary`);
    lines.push(`Total Orders,${stats?.totalOrders ?? 0}`);
    lines.push(`Completed Orders,${stats?.completedOrders ?? 0}`);
    lines.push(`Cancelled Orders,${stats?.cancelledOrders ?? 0}`);
    lines.push(`Total Revenue,₱${(stats?.totalRevenue ?? 0).toFixed(2)}`);
    lines.push(`Average Order Value,₱${(stats?.averageOrderValue ?? 0).toFixed(2)}`);
    lines.push(``);
    lines.push(`Best Sellers`);
    lines.push(`Item,Qty Sold,Revenue`);
    (bestSellers || []).forEach(item => {
      lines.push(`"${item.name || ""}",${item.totalQty ?? 0},₱${(item.totalRevenue ?? 0).toFixed(2)}`);
    });
    lines.push(``);
    lines.push(`Order Status Distribution`);
    lines.push(`Status,Count`);
    Object.entries(statusDist || {}).forEach(([status, count]) => {
      lines.push(`${status},${count}`);
    });

    const csv = lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  } catch (error) {
    throw new Error("Failed to export summary CSV.");
  }
}
