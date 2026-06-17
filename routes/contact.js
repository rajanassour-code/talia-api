import { Router } from 'express';
import pool from '../db.js';
import { sendContactNotification } from '../utils/mailer.js';

const router = Router();

// ─── POST /api/contact ───────────────────────────────────────────────────────
// Frontend Contact page form submission
router.post('/', async (req, res) => {
  const { full_name, email, message } = req.body;
  if (!full_name || !email || !message) {
    return res.status(400).json({ error: 'full_name, email, and message are required' });
  }
  try {
    const [result] = await pool.query(
      'INSERT INTO contact_messages (full_name, email, message) VALUES (?, ?, ?)',
      [full_name, email, message]
    );
    res.status(201).json({ success: true, id: result.insertId });

    // Fire-and-forget: notify admin by email
    sendContactNotification({ message_id: result.insertId, full_name, email, message }).catch(() => {});
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save message' });
  }
});

// ─── GET /api/contact ────────────────────────────────────────────────────────
// Admin: list all contact messages
router.get('/', async (req, res) => {
  try {
    const { unread } = req.query;
    let sql = 'SELECT * FROM contact_messages';
    const params = [];
    if (unread === 'true') { sql += ' WHERE is_read = 0'; }
    sql += ' ORDER BY submitted_at DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// ─── PATCH /api/contact/:id/read ─────────────────────────────────────────────
// Admin: mark a message as read
router.patch('/:id/read', async (req, res) => {
  try {
    await pool.query(
      'UPDATE contact_messages SET is_read = 1 WHERE message_id = ?',
      [req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update message' });
  }
});

export default router;
