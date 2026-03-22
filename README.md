# MunchMate 🍽️

A modern Canteen Management System built with React 18 and Firebase.

## Tech Stack

- **Frontend:** React 18.2, Bootstrap 5.3, Bootstrap Icons
- **Backend:** Firebase v10 (Firestore + Authentication)
- **Routing:** React Router DOM v6

## Features

### Admin
- Dashboard with sales stats, charts, and activity feed
- Menu management (CRUD, category filter, toggle availability)
- Inventory / stock management with low-stock alerts
- POS (Point-of-Sale) terminal
- Order management with real-time status updates
- Shift management for cashiers
- Reports with date-range queries and CSV export

### Cashier
- POS terminal (requires active shift)
- Order queue with status flow
- Clock in / out shift tracking

### Customer
- Browse menu and add to cart
- Place orders (cash or simulated card payment)
- Track order status in real-time
- Digital wallet with top-up

## Demo Accounts

| Role     | Email                 | Password      |
|----------|-----------------------|---------------|
| Admin    | admin@canteen.com     | Admin123!     |
| Cashier  | cashier@canteen.com   | Cashier123!   |
| Customer | customer1@gmail.com   | Customer123!  |
| Customer | customer2@gmail.com   | Customer123!  |

## Setup

```bash
# Install dependencies
npm install

# Seed Firebase with demo data (users, menu items, sample orders)
node seedData.js

# Start development server
npm start
```

The app will open at **http://localhost:3000**.

## Firebase Configuration

The Firebase project is already configured in `src/services/firebase.js`. Firestore collections used:

- `users` – user profiles and roles
- `menuItems` – food items
- `orders` – customer/POS orders
- `stock` – inventory records
- `wallets` – customer wallets
- `transactions` – wallet transactions
- `shifts` – cashier shift logs
- `activityLogs` – system activity feed

## Currency

Philippine Peso (₱) · Locale: en-PH
