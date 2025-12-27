# Koinos

A full-stack peer-to-peer marketplace application where users can buy and sell products directly with each other.

## The Story Behind Koinos

We at HERMEiAS wanted to launch Koinos, an open marketplace which originated in a Greek island where all Pirates, Mercenaries, and Kingdoms used to trade without any barriers. A place where commerce flowed freely, unencumbered by restrictions, where goods and services exchanged hands based solely on mutual agreement and trust.

However, we couldn't deploy the marketplace ourselves due to lack of infrastructure, and so we have decided to release this marketplace for anyone to redeploy or modify.

  
**Vivat Libertas**

## 🚀 Quick Deploy (One Click!)

### Docker (Easiest):
```bash
# Windows
deploy.bat

# Mac/Linux
chmod +x deploy.sh && ./deploy.sh

# Or manually
docker-compose up -d
```

### Cloud Platforms:
- Deploy to any cloud platform supporting Node.js
- See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed instructions

## Features

- **User Authentication**: Register, login, and manage user profiles
- **Product Listings**: Create, browse, search, and filter products
- **Messaging System**: Real-time messaging between buyers and sellers
- **Transaction Management**: Track purchases and sales
- **User Profiles**: View and edit user profiles with bio and location
- **Search & Filters**: Search products by keyword, category, and price range

## Transactions & Payment System

Koinos has been designed with flexibility in mind - you can integrate **any payment gateway** you want. The system supports multiple payment options:

### Payment Gateway Options

1. **MaxelPay Integration** (Pre-configured)
   - Ready-to-use payment gateway integration
   - Configure via environment variables (see [ENV_SETUP.md](ENV_SETUP.md))
   - Supports checkout flow, webhooks, and payment verification

2. **Self-Deployable Payment Gateway**
   - Integrate your own payment gateway solution
   - Fully customizable payment flow
   - Modify `server/services/maxelpay.js` or create your own payment service

3. **Balance/Gift Card System**
   - Built-in balance management system
   - Users can top up their account balance
   - Gift cards can be purchased and redeemed
   - Supports internal marketplace transactions without external payment processing

### Reseller Service Model

The gift card system is designed to work seamlessly with a **Reseller Service** model:

- **Resellers** can purchase gift cards in bulk
- Resellers pay for the gift cards they generate upfront
- This removes the complexity of payment processing for end users
- End users simply redeem gift cards to add balance to their accounts
- Perfect for marketplace models where resellers handle the payment infrastructure

You can implement your own reseller service that integrates with the balance system to generate and manage gift cards. This approach simplifies payment handling and allows for more flexible business models.

## Tech Stack

### Backend
- Node.js with Express
- JWT for authentication
- JSON file-based storage (easily migratable to database)
- RESTful API

### Frontend
- React 18
- React Router for navigation
- Axios for API calls
- Modern CSS with responsive design
- Vite for fast development

## Installation

1. **Install root dependencies:**
   ```bash
   npm install
   ```

2. **Install server dependencies:**
   ```bash
   cd server
   npm install
   ```

3. **Install client dependencies:**
   ```bash
   cd client
   npm install
   ```

## Running the Application

### Option 1: Run both server and client together
From the root directory:
```bash
npm run dev
```

### Option 2: Run separately

**Terminal 1 - Start the server:**
```bash
cd server
npm start
```
Server will run on `http://localhost:5000`

**Terminal 2 - Start the client:**
```bash
cd client
npm run dev
```
Client will run on `http://localhost:3000`

## Project Structure

```
p2p-marketplace/
├── server/
│   ├── index.js          # Express server and API routes
│   ├── data/             # JSON data storage (auto-created)
│   └── package.json
├── client/
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── pages/        # Page components
│   │   ├── context/      # React context (Auth)
│   │   └── App.jsx       # Main app component
│   └── package.json
└── package.json          # Root package.json
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user (protected)

### Products
- `GET /api/products` - Get all products (supports query params: search, category, minPrice, maxPrice, sellerId)
- `GET /api/products/:id` - Get single product
- `POST /api/products` - Create product (protected)
- `PUT /api/products/:id` - Update product (protected)
- `DELETE /api/products/:id` - Delete product (protected)
- `GET /api/categories` - Get all categories

### Messages
- `GET /api/messages` - Get messages for conversation (protected)
- `GET /api/conversations` - Get all conversations (protected)
- `POST /api/messages` - Send message (protected)
- `PUT /api/messages/read` - Mark messages as read (protected)

### Users
- `GET /api/users/:id` - Get user profile
- `PUT /api/users/profile` - Update user profile (protected)

### Transactions
- `GET /api/transactions` - Get user transactions (protected)
- `POST /api/transactions` - Create transaction (protected)
- `PUT /api/transactions/:id` - Update transaction status (protected)

### Balance
- `GET /api/balance` - Get user balance (protected)
- `GET /api/balance/history` - Get balance transaction history (protected)
- `POST /api/balance/topup` - Top up balance (protected)
- `POST /api/balance/verify-topup` - Verify topup payment (protected)
- `POST /api/balance/withdraw` - Request withdrawal (protected)

## Usage

1. **Register/Login**: Create an account or login to start using the marketplace
2. **Browse Products**: View all available products on the browse page
3. **Search & Filter**: Use search bar and filters to find specific products
4. **Create Listing**: Click "Sell" to create a new product listing
5. **View Product**: Click on any product to see details
6. **Message Seller**: Contact sellers directly through the messaging system
7. **Purchase**: Create a transaction to purchase a product
8. **Manage Transactions**: View and manage your purchases and sales

## Data Storage

The application uses JSON files for data storage by default:
- `server/data/users.json` - User accounts
- `server/data/products.json` - Product listings
- `server/data/messages.json` - Messages
- `server/data/transactions.json` - Transactions

These files are automatically created on first run. For production, consider migrating to a proper database (MongoDB, PostgreSQL, etc.).

## Environment Variables

For production, set the following environment variable:
- `JWT_SECRET` - Secret key for JWT tokens (defaults to 'your-secret-key-change-in-production')
- `PORT` - Server port (defaults to 5000)

## Future Enhancements

- Image upload functionality
- Rating and review system (already implemented)
- Email notifications
- Real-time messaging with WebSockets
- Advanced search with filters
- Product categories management
- Admin dashboard (already implemented)

## License

MIT

