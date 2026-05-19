# The Whuppinson's & Sons

<p align="center">
  <img src="logo.png" alt="The Whuppinson's Logo" width="400">
</p>

## Designs

<p align="center">
  <img src="assets/attachment.jpg" width="180">
  <img src="assets/attachment(1).jpg" width="180">
  <img src="assets/attachment(2).jpg" width="180">
  <img src="assets/attachment(3).jpg" width="180">
  <img src="assets/attachment(4).jpg" width="180">
</p>

## Overview

The Whuppinson's Shop is a high-performance, 3D-animated print-on-demand MVP. It integrates **Open Pay** for secure Stripe/Square payments and **Printful** for automated fulfillment.

## Features

- **Immersive 3D UI:** Powered by Three.js with custom-branded particle animations.
- **Seamless Checkout:** Integrated payment form via Open Pay.
- **Automated Fulfillment:** Orders are automatically submitted to Printful upon successful payment.
- **Dev Preview Mode:** Standalone frontend preview with mock payment support for rapid iteration.

---

## Quickstart

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v16+)
- [Printful Account](https://www.printful.com/)
- [Stripe Account](https://stripe.com/)

### 2. Installation

Clone the repository and install dependencies for both frontend and backend:

```bash
# Install Backend Dependencies
cd backend
npm install

# Install Frontend Dependencies
cd ../frontend
npm install
```

### 3. Environment Setup

Create a `.env` file in the `backend/` directory:

```env
PORT=5252
PAYMENT_PROVIDER=stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
PRINTFUL_API_KEY=your_printful_api_key
FRONTEND_URL=http://localhost:3000
NODE_ENV=development
```

### 4. Running the Shop

#### **Dev Preview Mode (No Backend Required)**
To see the UI and test the mock checkout flow:
```bash
cd frontend
npm start
```
Open [http://localhost:3000](http://localhost:3000)

#### **Production/Full Mode**
1. Start the backend:
   ```bash
   cd backend
   npm start
   ```
2. Start the frontend:
   ```bash
   cd frontend
   npm start
   ```

---

## Deployment

1. Build the React frontend:
   ```bash
   cd frontend
   npm run build
   ```
2. The `frontend/build/` directory contains your static assets, which can be served by the backend or a CDN.

## License
© 2026 The Whuppinson's. All rights reserved.
