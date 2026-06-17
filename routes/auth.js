import { Router } from 'express';
import pool from '../db.js';

const router = Router();

// POST /api/auth/login
// Body: { email, password }
// Returns: { success, admin: { id, email, fullName } }
// Note: password is stored plain-text matching the original app's behaviour.
// Replace with bcrypt in production.
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT * FROM admin_users WHERE email = ? AND is_active = 1',
      [email]
    );

    if (!rows.length || rows[0].password_hash !== password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const admin = rows[0];

    // Update last_login
    await pool.query(
      'UPDATE admin_users SET last_login = NOW() WHERE admin_id = ?',
      [admin.admin_id]
    );

    res.json({
      success: true,
      admin: {
        id:       admin.admin_id,
        email:    admin.email,
        fullName: admin.full_name,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// GET /api/auth/stats  — Admin dashboard counts
router.get('/stats', async (_req, res) => {
  try {
    const [[products]]    = await pool.query('SELECT COUNT(*) AS total FROM products WHERE is_deleted = 0');
    const [[featured]]    = await pool.query('SELECT COUNT(*) AS total FROM products WHERE is_featured = 1 AND is_deleted = 0');
    const [[inStock]]     = await pool.query('SELECT COUNT(*) AS total FROM products WHERE in_stock = 1 AND is_deleted = 0');
    const [[outOfStock]]  = await pool.query('SELECT COUNT(*) AS total FROM products WHERE in_stock = 0 AND is_deleted = 0');
    const [[purchases]]   = await pool.query('SELECT COUNT(*) AS total FROM purchases');
    const [[revenue]]     = await pool.query("SELECT COALESCE(SUM(total_amount),0) AS total FROM purchases WHERE status != 'cancelled'");
    const [[unreadMsgs]]  = await pool.query('SELECT COUNT(*) AS total FROM contact_messages WHERE is_read = 0');
    const [[subscribers]] = await pool.query('SELECT COUNT(*) AS total FROM newsletter_subscribers WHERE is_active = 1');

    res.json({
      products:       products.total,
      featured:       featured.total,
      inStock:        inStock.total,
      outOfStock:     outOfStock.total,
      purchases:      purchases.total,
      revenue:        parseFloat(revenue.total),
      unreadMessages: unreadMsgs.total,
      subscribers:    subscribers.total,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

export default router;
