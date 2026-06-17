import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import pool from '../db.js';

const router = Router();

// ─── helpers ────────────────────────────────────────────────────────────────

// Map DB row → frontend shape (matches original products.json keys)
function toFrontend(row) {
  return {
    id:          row.product_id,
    name:        row.name,
    description: row.description,
    price:       parseFloat(row.price),
    category:    row.category_name,
    image:       row.image_url,
    inStock:     row.in_stock === 1,
    featured:    row.is_featured === 1,
  };
}

// Resolve category name → id (create if missing)
async function resolveCategoryId(conn, categoryName) {
  const [rows] = await conn.query(
    'SELECT category_id FROM categories WHERE name = ?', [categoryName]
  );
  if (rows.length) return rows[0].category_id;
  const [result] = await conn.query(
    'INSERT INTO categories (name) VALUES (?)', [categoryName]
  );
  return result.insertId;
}

// ─── GET /api/products ───────────────────────────────────────────────────────
// Query params: category, featured, inStock, search, page, limit
router.get('/', async (req, res) => {
  try {
    const { category, featured, inStock, search, page = 1, limit = 100 } = req.query;

    let sql = `
      SELECT p.*, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.category_id
      WHERE p.is_deleted = 0
    `;
    const params = [];

    if (category) {
      sql += ' AND c.name = ?';
      params.push(category);
    }
    if (featured !== undefined) {
      sql += ' AND p.is_featured = ?';
      params.push(featured === 'true' ? 1 : 0);
    }
    if (inStock !== undefined) {
      sql += ' AND p.in_stock = ?';
      params.push(inStock === 'true' ? 1 : 0);
    }
    if (search) {
      sql += ' AND (p.name LIKE ? OR p.description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY p.created_at DESC';

    const offset = (Number(page) - 1) * Number(limit);
    sql += ' LIMIT ? OFFSET ?';
    params.push(Number(limit), offset);

    const [rows] = await pool.query(sql, params);
    res.json(rows.map(toFrontend));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// ─── GET /api/products/:id ───────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.category_id
       WHERE p.product_id = ? AND p.is_deleted = 0`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Product not found' });
    res.json(toFrontend(rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// ─── POST /api/products ──────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  const { name, description, price, category, image, inStock, featured } = req.body;

  if (!name || !price || !category) {
    return res.status(400).json({ error: 'name, price, and category are required' });
  }

  const conn = await pool.getConnection();
  try {
    const categoryId = await resolveCategoryId(conn, category);
    const productId  = uuidv4();

    await conn.query(
      `INSERT INTO products
         (product_id, name, description, price, category_id, image_url, in_stock, is_featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        name,
        description || '',
        parseFloat(price),
        categoryId,
        image || '',
        inStock  !== false ? 1 : 0,
        featured ? 1 : 0,
      ]
    );

    const [rows] = await conn.query(
      `SELECT p.*, c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.category_id
       WHERE p.product_id = ?`,
      [productId]
    );
    res.status(201).json(toFrontend(rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create product' });
  } finally {
    conn.release();
  }
});

// ─── PUT /api/products/:id ───────────────────────────────────────────────────
router.put('/:id', async (req, res) => {
  const { name, description, price, category, image, inStock, featured } = req.body;
  const conn = await pool.getConnection();
  try {
    const [existing] = await conn.query(
      'SELECT product_id FROM products WHERE product_id = ? AND is_deleted = 0',
      [req.params.id]
    );
    if (!existing.length) return res.status(404).json({ error: 'Product not found' });

    const updates = [];
    const params  = [];

    if (name        !== undefined) { updates.push('name = ?');        params.push(name); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description); }
    if (price       !== undefined) { updates.push('price = ?');       params.push(parseFloat(price)); }
    if (image       !== undefined) { updates.push('image_url = ?');   params.push(image); }
    if (inStock     !== undefined) { updates.push('in_stock = ?');    params.push(inStock ? 1 : 0); }
    if (featured    !== undefined) { updates.push('is_featured = ?'); params.push(featured ? 1 : 0); }

    if (category !== undefined) {
      const catId = await resolveCategoryId(conn, category);
      updates.push('category_id = ?');
      params.push(catId);
    }

    if (updates.length) {
      params.push(req.params.id);
      await conn.query(
        `UPDATE products SET ${updates.join(', ')} WHERE product_id = ?`,
        params
      );
    }

    const [rows] = await conn.query(
      `SELECT p.*, c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.category_id
       WHERE p.product_id = ?`,
      [req.params.id]
    );
    res.json(toFrontend(rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update product' });
  } finally {
    conn.release();
  }
});

// ─── DELETE /api/products/:id  (soft delete) ────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await pool.query(
      'UPDATE products SET is_deleted = 1 WHERE product_id = ? AND is_deleted = 0',
      [req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Product not found' });
    res.json({ success: true, message: 'Product deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

export default router;
