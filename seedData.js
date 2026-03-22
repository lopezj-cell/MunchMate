/**
 * MunchMate Seed Data Script
 * Run with: node seedData.js
 *
 * Seeds Firebase with demo users and menu items.
 * Requires Firebase project rules to be open (allow read, write: if true).
 */

const { initializeApp } = require("firebase/app");
const { getFirestore, collection, addDoc, getDocs, setDoc, doc, serverTimestamp } = require("firebase/firestore");
const { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } = require("firebase/auth");

const firebaseConfig = {
  apiKey: "AIzaSyCyY9B_wdOI9NSdGn_JFZyCbpRU-5PMXmQ",
  authDomain: "canteenmanagementsystemdb.firebaseapp.com",
  projectId: "canteenmanagementsystemdb",
  storageBucket: "canteenmanagementsystemdb.firebasestorage.app",
  messagingSenderId: "10463457611",
  appId: "1:10463457611:web:21ae003e0c45addcdaf8ce",
  measurementId: "G-T0MZB6KL6T"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

const USERS = [
  { email: "admin@canteen.com", password: "Admin123!", role: "admin", displayName: "Admin" },
  { email: "cashier@canteen.com", password: "Cashier123!", role: "cashier", displayName: "Cashier" },
  { email: "customer1@gmail.com", password: "Customer123!", role: "customer", displayName: "Juan dela Cruz" },
  { email: "customer2@gmail.com", password: "Customer123!", role: "customer", displayName: "Maria Santos" }
];

const MENU_ITEMS = [
  { name: "Chicken Adobo", image: "https://images.unsplash.com/photo-1625937286930-3c5e1f681222?w=400", category: "Chicken", price: 75, stock: 50, description: "Classic Filipino chicken braised in soy sauce and vinegar" },
  { name: "Fried Chicken", image: "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=400", category: "Chicken", price: 65, stock: 40, description: "Crispy golden fried chicken" },
  { name: "Chicken Inasal", image: "https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?w=400", category: "Chicken", price: 85, stock: 30, description: "Bacolod-style grilled chicken" },
  { name: "Pork Sinigang", image: "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=400", category: "Pork", price: 85, stock: 35, description: "Sour tamarind soup with pork belly" },
  { name: "Lechon Kawali", image: "https://images.unsplash.com/photo-1544025162-d76694265947?w=400", category: "Pork", price: 95, stock: 25, description: "Deep-fried crispy pork belly" },
  { name: "Pork Sisig", image: "https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?w=400", category: "Pork", price: 90, stock: 30, description: "Sizzling chopped pork cheeks" },
  { name: "Beef Tapa", image: "https://images.unsplash.com/photo-1529694157872-4e0c0f3b238b?w=400", category: "Beef", price: 90, stock: 25, description: "Sweet cured beef slices" },
  { name: "Beef Caldereta", image: "https://images.unsplash.com/photo-1574484284002-952d92456975?w=400", category: "Beef", price: 100, stock: 20, description: "Rich tomato-based beef stew" },
  { name: "Bulalo", image: "https://images.unsplash.com/photo-1547592180-85f173990554?w=400", category: "Beef", price: 120, stock: 15, description: "Hearty bone marrow soup" },
  { name: "Grilled Bangus", image: "https://images.unsplash.com/photo-1510130113356-d94a809c4e85?w=400", category: "Seafood", price: 95, stock: 20, description: "Stuffed and grilled milkfish" },
  { name: "Shrimp Sinigang", image: "https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?w=400", category: "Seafood", price: 110, stock: 15, description: "Tamarind soup with fresh shrimp" },
  { name: "Pancit Canton", image: "https://images.unsplash.com/photo-1585032226651-759b368d7246?w=400", category: "Noodles", price: 55, stock: 40, description: "Stir-fried egg noodles" },
  { name: "Pancit Bihon", image: "https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?w=400", category: "Noodles", price: 50, stock: 45, description: "Rice vermicelli stir-fry" },
  { name: "Plain Rice", image: "https://images.unsplash.com/photo-1516684732162-798a0062be99?w=400", category: "Sides", price: 15, stock: 100, description: "Steamed white rice" },
  { name: "Garlic Rice", image: "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=400", category: "Sides", price: 20, stock: 80, description: "Fragrant garlic fried rice" },
  { name: "Coleslaw", image: "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400", category: "Sides", price: 25, stock: 50, description: "Fresh creamy coleslaw" },
  { name: "Lumpiang Shanghai", image: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=400", category: "Sides", price: 35, stock: 60, description: "Crispy spring rolls (6 pcs)" },
  { name: "Leche Flan", image: "https://images.unsplash.com/photo-1570197788417-0e82375c9be7?w=400", category: "Desserts", price: 45, stock: 30, description: "Rich caramel custard" },
  { name: "Halo-Halo", image: "https://images.unsplash.com/photo-1514190051997-0f6f39ca5cde?w=400", category: "Desserts", price: 55, stock: 25, description: "Mixed shaved ice with toppings" },
  { name: "Turon", image: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400", category: "Desserts", price: 20, stock: 40, description: "Fried banana spring rolls" },
  { name: "Iced Tea", image: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400", category: "Beverages", price: 25, stock: 60, description: "Refreshing house-blend iced tea" },
  { name: "Calamansi Juice", image: "https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=400", category: "Beverages", price: 20, stock: 50, description: "Fresh Philippine lime juice" },
  { name: "Mango Shake", image: "https://images.unsplash.com/photo-1623065422902-30a2d299bbe4?w=400", category: "Beverages", price: 45, stock: 30, description: "Creamy mango smoothie" },
  { name: "Coffee", image: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=400", category: "Beverages", price: 30, stock: 50, description: "Freshly brewed barako coffee" },
  { name: "Bottled Water", image: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400", category: "Beverages", price: 15, stock: 100, description: "500ml purified drinking water" }
];

async function seedUsers() {
  console.log("Seeding users...");
  for (const u of USERS) {
    try {
      let uid;
      try {
        const cred = await createUserWithEmailAndPassword(auth, u.email, u.password);
        uid = cred.user.uid;
        console.log("  Created user: " + u.email);
      } catch (e) {
        if (e.code === "auth/email-already-in-use") {
          const cred = await signInWithEmailAndPassword(auth, u.email, u.password);
          uid = cred.user.uid;
          console.log("  User exists: " + u.email);
        } else {
          console.log("  Failed: " + u.email + " - " + e.message);
          continue;
        }
      }
      await setDoc(doc(db, "users", uid), {
        email: u.email,
        displayName: u.displayName,
        role: u.role,
        createdAt: serverTimestamp()
      });
    } catch (e) {
      console.log("  Error with " + u.email + ": " + e.message);
    }
  }
}

async function seedMenuItems() {
  console.log("Seeding menu items...");
  const snap = await getDocs(collection(db, "menuItems"));
  if (!snap.empty) {
    console.log("  Menu already has " + snap.size + " items. Skipping.");
    return;
  }
  for (const item of MENU_ITEMS) {
    await addDoc(collection(db, "menuItems"), {
      ...item,
      available: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }
  console.log("  Seeded " + MENU_ITEMS.length + " menu items.");
}

async function seedSampleOrders() {
  console.log("Seeding sample orders...");
  const snap = await getDocs(collection(db, "orders"));
  if (!snap.empty) {
    console.log("  Orders already exist (" + snap.size + "). Skipping.");
    return;
  }
  const sampleOrders = [
    {
      orderNumber: "ORD-SEED001",
      items: [
        { menuItemId: "", name: "Chicken Adobo", price: 75, quantity: 2, image: "" },
        { menuItemId: "", name: "Plain Rice", price: 15, quantity: 2, image: "" }
      ],
      totalAmount: 180,
      status: "completed",
      customerName: "Juan dela Cruz",
      customerId: "",
      paymentMethod: "cash",
      orderType: "pos",
      cashierName: "Cashier",
      notes: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    },
    {
      orderNumber: "ORD-SEED002",
      items: [
        { menuItemId: "", name: "Pork Sisig", price: 90, quantity: 1, image: "" },
        { menuItemId: "", name: "Iced Tea", price: 25, quantity: 1, image: "" },
        { menuItemId: "", name: "Garlic Rice", price: 20, quantity: 1, image: "" }
      ],
      totalAmount: 135,
      status: "completed",
      customerName: "Maria Santos",
      customerId: "",
      paymentMethod: "cash",
      orderType: "online",
      cashierName: "",
      notes: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    },
    {
      orderNumber: "ORD-SEED003",
      items: [
        { menuItemId: "", name: "Bulalo", price: 120, quantity: 1, image: "" },
        { menuItemId: "", name: "Coffee", price: 30, quantity: 2, image: "" }
      ],
      totalAmount: 180,
      status: "completed",
      customerName: "Walk-in",
      customerId: "",
      paymentMethod: "cash",
      orderType: "pos",
      cashierName: "Admin",
      notes: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }
  ];
  for (const order of sampleOrders) {
    await addDoc(collection(db, "orders"), order);
  }
  console.log("  Seeded 3 sample orders.");
}

async function main() {
  console.log("\nMunchMate - Seed Data Script\n");
  try {
    await seedUsers();
    await seedMenuItems();
    await seedSampleOrders();
    console.log("\nSeeded successfully!\n");
  } catch (e) {
    console.error("\nSeed failed:", e.message);
  }
  process.exit(0);
}

main();
