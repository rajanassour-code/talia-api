import { Router } from 'express';
import pool from '../db.js';
import { sendOrderNotification } from '../utils/mailer.js';

const router = Router();

// ─── GET /api/purchases ──────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    let sql = 'SELECT * FROM purchases WHERE 1=1';
    const params = [];
    if (status) { sql += ' AND status = ?'; params.push(status); }
    sql += ' ORDER BY purchased_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const [purchases] = await pool.query(sql, params);
    const ids = purchases.map(p => p.purchase_id);
    let items = [];
    if (ids.length) {
      [items] = await pool.query('SELECT * FROM purchase_items WHERE purchase_id IN (?)', [ids]);
    }
    const byPurchase = {};
    for (const item of items) {
      if (!byPurchase[item.purchase_id]) byPurchase[item.purchase_id] = [];
      byPurchase[item.purchase_id].push(item);
    }
    res.json(purchases.map(p => ({ ...p, items: byPurchase[p.purchase_id] || [] })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch purchases' });
  }
});

// ─── GET /api/purchases/:id ──────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const [[purchase]] = await pool.query('SELECT * FROM purchases WHERE purchase_id = ?', [req.params.id]);
    if (!purchase) return res.status(404).json({ error: 'Purchase not found' });
    const [items] = await pool.query('SELECT * FROM purchase_items WHERE purchase_id = ?', [req.params.id]);
    res.json({ ...purchase, items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch purchase' });
  }
});

// ─── POST /api/purchases ─────────────────────────────────────────────────────
// Places order + marks products out of stock when quantity reaches 0
router.post('/', async (req, res) => {
  const { customer_name, customer_email, customer_phone, customer_address, items } = req.body;
  if (!items || !items.length) {
    return res.status(400).json({ error: 'Order must have at least one item' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Fetch & validate all products
    const productIds = items.map(i => i.product_id);
    const [products] = await conn.query(
      'SELECT product_id, name, price, image_url, in_stock FROM products WHERE product_id IN (?) AND is_deleted = 0',
      [productIds]
    );

    const productMap = {};
    for (const p of products) productMap[p.product_id] = p;

    for (const item of items) {
      const p = productMap[item.product_id];
      if (!p)         return res.status(400).json({ error: `Product not found: ${item.product_id}` });
      if (!p.in_stock) return res.status(400).json({ error: `"${p.name}" is out of stock` });
    }

    // 2. Calculate total
    let total = 0;
    const lineItems = items.map(item => {
      const p        = productMap[item.product_id];
      const qty      = Math.max(1, Number(item.quantity) || 1);
      const subtotal = parseFloat(p.price) * qty;
      total += subtotal;
      return { product_id: item.product_id, name: p.name, image: p.image_url, price: p.price, qty, subtotal };
    });

    // 3. Insert purchase
    const [result] = await conn.query(
      `INSERT INTO purchases (customer_name, customer_email, customer_phone, customer_address, total_amount, status)
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [customer_name, customer_email, customer_phone, customer_address, total]
    );
    const purchaseId = result.insertId;

    // 4. Insert line items
    for (const li of lineItems) {
      await conn.query(
        `INSERT INTO purchase_items (purchase_id, product_id, product_name, product_image_url, unit_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [purchaseId, li.product_id, li.name, li.image, li.price, li.qty, li.subtotal]
      );
    }

    // 5. Mark products as out of stock (each purchase of a machine = sold out)
    //    This reflects the real-world model: each machine is a single physical unit.
    //    If you track exact inventory numbers, replace this with a quantity decrement.
    for (const item of items) {
      await conn.query(
        'UPDATE products SET in_stock = 0 WHERE product_id = ?',
        [item.product_id]
      );
    }

    await conn.commit();

    const [[purchase]] = await conn.query('SELECT * FROM purchases WHERE purchase_id = ?', [purchaseId]);
    const [dbItems]    = await conn.query('SELECT * FROM purchase_items WHERE purchase_id = ?', [purchaseId]);
    res.status(201).json({ ...purchase, items: dbItems });

    // Fire-and-forget: send order notification email (doesn't block the response)
    sendOrderNotification(purchase, dbItems).catch(() => {});

  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Failed to place order' });
  } finally {
    conn.release();
  }
});

// ─── PATCH /api/purchases/:id/status ─────────────────────────────────────────
// When order is cancelled → restore stock
router.patch('/:id/status', async (req, res) => {
  const VALID = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
  const { status } = req.body;
  if (!VALID.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${VALID.join(', ')}` });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[purchase]] = await conn.query('SELECT * FROM purchases WHERE purchase_id = ?', [req.params.id]);
    if (!purchase) return res.status(404).json({ error: 'Purchase not found' });

    // If cancelling → restore stock for all items in this order
    if (status === 'cancelled' && purchase.status !== 'cancelled') {
      const [items] = await conn.query('SELECT product_id FROM purchase_items WHERE purchase_id = ?', [req.params.id]);
      for (const item of items) {
        await conn.query('UPDATE products SET in_stock = 1 WHERE product_id = ?', [item.product_id]);
      }
    }

    // If un-cancelling (cancelled → something else) → mark out of stock again
    if (purchase.status === 'cancelled' && status !== 'cancelled') {
      const [items] = await conn.query('SELECT product_id FROM purchase_items WHERE purchase_id = ?', [req.params.id]);
      for (const item of items) {
        await conn.query('UPDATE products SET in_stock = 0 WHERE product_id = ?', [item.product_id]);
      }
    }

    await conn.query('UPDATE purchases SET status = ? WHERE purchase_id = ?', [status, req.params.id]);
    await conn.commit();

    const [[updated]] = await conn.query('SELECT * FROM purchases WHERE purchase_id = ?', [req.params.id]);
    res.json(updated);
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Failed to update order status' });
  } finally {
    conn.release();
  }
});

export default router;
