import { Router } from 'express';
import pool from '../db.js';

const router = Router();

// POST /api/newsletter  — subscribe
router.post('/', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'email is required' });

  try {
    await pool.query(
      `INSERT INTO newsletter_subscribers (email)
       VALUES (?)
       ON DUPLICATE KEY UPDATE is_active = 1`,
      [email]
    );
    res.status(201).json({ success: true, message: 'Subscribed successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to subscribe' });
  }
});

// GET /api/newsletter  — admin: list all subscribers
router.get('/', async (_req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch subscribers' });
  }
});

export default router;
