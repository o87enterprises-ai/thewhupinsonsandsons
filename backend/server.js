require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createPrintfulOrder } = require('./printful');
const { createProvider, getAvailableProviders } = require('./providers');

// ── Provider Initialization ──────────────────────────────────────────────────
const providerName = process.env.PAYMENT_PROVIDER || 'stripe';
let paymentProvider;

try {
  const providerConfig = getProviderConfig(providerName);
  paymentProvider = createProvider(providerName, providerConfig);
  console.log(`✅ Payment provider initialized: ${paymentProvider.getName()}`);
} catch (error) {
  console.error(`❌ Failed to initialize payment provider "${providerName}":`, error.message);
  process.exit(1);
}

const app = express();

// ── Security Middleware ──────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false,
}));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Body Parsing ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));

// ── Rate Limiting ────────────────────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many payment attempts, please try again later.' },
});

const refundLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: { error: 'Too many refund requests, please contact support.' },
});

app.use('/api/', apiLimiter);

// ── Validation Helpers ───────────────────────────────────────────────────────
function validateAmount(amount) {
  const n = Number(amount);
  if (!Number.isInteger(n) || n < 50) {
    throw new Error('Invalid amount. Must be a positive integer in cents (minimum $0.50).');
  }
  if (n > 999999999) {
    throw new Error('Amount exceeds maximum allowed value.');
  }
  return n;
}

function sanitizeCurrency(currency) {
  const allowed = ['usd', 'eur', 'gbp', 'cad', 'aud', 'jpy'];
  const c = (currency || 'usd').toLowerCase();
  if (!allowed.includes(c)) {
    throw new Error(`Unsupported currency: ${currency}. Allowed: ${allowed.join(', ')}`);
  }
  return c;
}

// ── Routes ───────────────────────────────────────────────────────────────────

// Health check (minimal info disclosure)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Get frontend configuration (public keys only)
app.get('/api/payment-config', (req, res) => {
  res.json(paymentProvider.getFrontendConfig());
});

// Create Payment Intent
app.post('/api/create-payment-intent', paymentLimiter, async (req, res) => {
  try {
    const { amount, currency, metadata } = req.body;

    const validatedAmount = validateAmount(amount);
    const validatedCurrency = sanitizeCurrency(currency);

    const result = await paymentProvider.createPaymentIntent({
      amount: validatedAmount,
      currency: validatedCurrency,
      metadata: typeof metadata === 'object' ? metadata : {},
    });

    res.json(result);
  } catch (error) {
    console.error('Payment intent error:', error.message);
    res.status(400).json({ error: error.message });
  }
});

// Complete Payment (provider-specific, e.g., Square)
app.post('/api/complete-payment', paymentLimiter, async (req, res) => {
  try {
    const { sourceId, idempotencyKey, amount, currency } = req.body;

    if (!sourceId) {
      return res.status(400).json({ error: 'Missing required field: sourceId' });
    }

    const validatedAmount = validateAmount(amount);
    const validatedCurrency = sanitizeCurrency(currency);

    const result = await paymentProvider.confirmPayment({
      sourceId,
      idempotencyKey,
      amount: validatedAmount,
      currency: validatedCurrency,
    });

    res.json(result);
  } catch (error) {
    console.error('Payment completion error:', error.message);
    res.status(400).json({ error: error.message });
  }
});

// Refund Payment (stricter rate limit)
app.post('/api/refund', refundLimiter, async (req, res) => {
  try {
    const { paymentId, amount } = req.body;

    if (!paymentId) {
      return res.status(400).json({ error: 'Missing required field: paymentId' });
    }

    const result = await paymentProvider.refund(paymentId, amount ? validateAmount(amount) : undefined);
    res.json(result);
  } catch (error) {
    console.error('Refund error:', error.message);
    res.status(400).json({ error: error.message });
  }
});

// Submit order to Printful after payment
app.post('/api/submit-order', async (req, res) => {
  try {
    const { customer, variantId } = req.body;
    
    if (!customer || !customer.address) {
       return res.status(400).json({ error: 'Missing customer address information' });
    }

    const order = await createPrintfulOrder({
      ...customer,
      variantId: variantId || 302535305, // default variant ID
    });
    
    res.json({ success: true, order });
  } catch (err) {
    console.error('Printful submission error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Webhook handler (raw body for signature verification)
app.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  let event;

  try {
    event = paymentProvider.verifyWebhook(req.body, req.headers);
  } catch (err) {
    console.error('Webhook verification failed:', err.message);
    return res.status(400).send('Webhook verification failed');
  }

  if (!event) {
    return res.status(400).send('Invalid webhook signature');
  }

  // Normalize event types across providers
  const eventType = event.type || event.notification?.type;

  switch (eventType) {
    case 'payment_intent.succeeded':
    case 'payment.completed':
      console.log('✅ Payment succeeded:', event.id || 'unknown');
      break;

    case 'payment_intent.payment_failed':
    case 'payment.failed':
      console.log('❌ Payment failed:', event.id || 'unknown');
      break;

    case 'payment_intent.created':
    case 'payment.created':
      console.log('📝 Payment created:', event.id || 'unknown');
      break;

    default:
      console.log(`ℹ️  Unhandled event type: ${eventType}`);
  }

  res.json({ received: true });
});

// ── Error Handling ───────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({
    error: 'Internal server error',
  });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── Provider Config Resolution ───────────────────────────────────────────────
function getProviderConfig(provider) {
  switch (provider.toLowerCase()) {
    case 'stripe':
      return {
        secretKey: process.env.STRIPE_SECRET_KEY,
        webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
      };

    case 'square':
      return {
        accessToken: process.env.SQUARE_ACCESS_TOKEN,
        environment: process.env.SQUARE_ENVIRONMENT || 'sandbox',
        locationId: process.env.SQUARE_LOCATION_ID,
        applicationId: process.env.SQUARE_APPLICATION_ID,
        webhookSignatureKey: process.env.SQUARE_WEBHOOK_SIGNATURE_KEY,
      };

    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

// ── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5252;
app.listen(PORT, () => {
  console.log(`🚀 Open Pay server running on port ${PORT}`);
  console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`💳 Active provider: ${paymentProvider.getName()}`);
});

module.exports = app;
