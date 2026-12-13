'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const order1001 = {
  id: 1001,
  coupon: '',
  items: [
    { id: 1, name: 'Rice', sku: 'RICE-1006', price: 100, qty: 2, hsn: '1006', gstRate: 5 },
    { id: 2, name: 'Ghee', sku: 'GHEE-0405', price: 50, qty: 2, hsn: '0405', gstRate: 12 }
  ]
};

const order1002 = {
  id: 1002,
  coupon: 'SAVE10',
  items: [
    { id: 1, name: 'Rice', sku: 'RICE-1006', price: 1000, qty: 1, hsn: '1006', gstRate: 5 },
    { id: 2, name: 'Ghee', sku: 'GHEE-0405', price: 500, qty: 1, hsn: '0405', gstRate: 12 }
  ]
};

const order1004 = {
  id: 1004,
  coupon: 'SAVE10',
  items: [
    {
      id: 5,
      name: 'Cold-Pressed Groundnut Oil 5L',
      sku: 'OIL-002',
      price: 1120,
      qty: 2,
      hsn: '1508',
      gstRate: undefined
    }
  ]
};

const order1008 = {
  id: 1008,
  coupon: '',
  items: [
    { id: 4, name: 'Coffee', sku: 'COFFEE-0901', price: 200, qty: 2, hsn: '0901', gstRate: 18 },
    { id: 5, name: 'Syrup', sku: 'SYRUP-2106', price: 500, qty: 1, hsn: '2106', gstRate: 18 }
  ]
};

function assertCurrentInvoice(order, expected) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printedInvoice = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total
    },
    expected.checkout
  );
  assert.deepEqual(
    {
      subtotal: printedInvoice.subtotal,
      discount: printedInvoice.discount,
      tax: printedInvoice.tax,
      cgst: printedInvoice.cgst,
      sgst: printedInvoice.sgst,
      total: printedInvoice.total,
      gstPercent: printedInvoice.rows.map((row) => row.gstPercent),
      lineTax: printedInvoice.rows.map((row) => row.lineTax)
    },
    expected.invoice
  );
}

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% items without coupon', () => {
  assertCurrentInvoice(order1001, {
    checkout: { subtotal: 300, discount: 0, tax: 22, total: 322 },
    invoice: {
      subtotal: 300,
      discount: 0,
      tax: 22,
      cgst: 11,
      sgst: 11,
      total: 322,
      gstPercent: [5, 12],
      lineTax: [10, 12]
    }
  });
});

test('FIXED BEHAVIOUR: #1002 invoice discount and GST equal checkout', () => {
  assertCurrentInvoice(order1002, {
    checkout: { subtotal: 1500, discount: 150, tax: 99, total: 1449 },
    invoice: {
      subtotal: 1500,
      discount: 150,
      tax: 99,
      cgst: 49.5,
      sgst: 49.5,
      total: 1449,
      gstPercent: [5, 12],
      lineTax: [45, 54]
    }
  });
});

test('FIXED BEHAVIOUR: #1004 invoice uses the HSN slab and ₹150 checkout cap', () => {
  assertCurrentInvoice(order1004, {
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    invoice: {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      gstPercent: [5],
      lineTax: [104.5]
    }
  });
});

test('CURRENT BEHAVIOUR: #1008 all 18% items without coupon', () => {
  assertCurrentInvoice(order1008, {
    checkout: { subtotal: 900, discount: 0, tax: 162, total: 1062 },
    invoice: {
      subtotal: 900,
      discount: 0,
      tax: 162,
      cgst: 81,
      sgst: 81,
      total: 1062,
      gstPercent: [18, 18],
      lineTax: [72, 90]
    }
  });
});

test('FIXED BEHAVIOUR: invoice figures equal checkout for the four reported order shapes', async (t) => {
  for (const order of [order1001, order1002, order1004, order1008]) {
    await t.test(`#${order.id}`, () => {
      const checkout = pricing.computeTotals(order.items, order.coupon);
      const printedInvoice = invoice.computeInvoiceFigures(order);
      const invoiceFigures = {
        subtotal: printedInvoice.subtotal,
        discount: printedInvoice.discount,
        tax: printedInvoice.tax,
        cgst: printedInvoice.cgst,
        sgst: printedInvoice.sgst,
        total: printedInvoice.total,
        lines: printedInvoice.rows.map((row) => ({
          gross: row.line,
          gstPercent: row.gstPercent,
          tax: row.lineTax
        }))
      };
      const checkoutFigures = {
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        tax: checkout.tax,
        cgst: checkout.cgst,
        sgst: checkout.sgst,
        total: checkout.total,
        lines: checkout.lines.map((line) => ({
          gross: line.gross,
          gstPercent: line.gstPercent,
          tax: line.tax
        }))
      };

      assert.deepEqual(invoiceFigures, checkoutFigures);
    });
  }
});
