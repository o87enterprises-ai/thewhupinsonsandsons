const fetch = require('node-fetch');

const PRINTFUL_API = 'https://api.printful.com';

async function createPrintfulOrder({ customerName, address, city, state, zip, country, variantId, quantity = 1 }) {
  const PRINTFUL_TOKEN = process.env.PRINTFUL_API_KEY;
  if (!PRINTFUL_TOKEN) {
    throw new Error('PRINTFUL_API_KEY is not defined in environment variables');
  }

  const orderData = {
    recipient: {
      name: customerName,
      address1: address,
      city,
      state_code: state,
      country_code: country,
      zip
    },
    items: [
      {
        variant_id: variantId,
        quantity
      }
    ]
  };

  const response = await fetch(`${PRINTFUL_API}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${PRINTFUL_TOKEN}`
    },
    body: JSON.stringify(orderData)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Printful error: ${JSON.stringify(error)}`);
  }
  return response.json();
}

module.exports = { createPrintfulOrder };
