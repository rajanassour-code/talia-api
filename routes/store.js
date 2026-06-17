import { Router } from 'express';
import pool from '../db.js';

const router = Router();

// ─── GET /api/store ──────────────────────────────────────────────────────────
router.get('/', async (_req, res) => {
  try {
    const [[store]]  = await pool.query('SELECT * FROM store WHERE store_id = 1');
    const [hours]    = await pool.query('SELECT * FROM business_hours WHERE store_id = 1 ORDER BY sort_order');
    const [features] = await pool.query('SELECT * FROM store_features WHERE is_active = 1 ORDER BY sort_order');

    if (!store) return res.status(404).json({ error: 'Store not found' });

    res.json({
      ...store,
      businessHours: hours.map(h => ({
        day:      h.day_label,
        time:     h.is_closed ? 'Closed' : `${h.open_time} – ${h.close_time}`,
        isClosed: h.is_closed === 1,
      })),
      features: features.map(f => ({
        id:          f.feature_id,
        icon:        f.icon_name,
        title:       f.title,
        description: f.description,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch store info' });
  }
});

// ─── PUT /api/store ──────────────────────────────────────────────────────────
router.put('/', async (req, res) => {
  const allowed = [
    'store_name','tagline','about_short','about_long','mission_statement',
    'why_fanar','address','city','country','phone','email',
    'map_embed_url','hero_image_url','about_image_url',
  ];
  const updates = [];
  const params  = [];

  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates.push(`${key} = ?`);
      params.push(req.body[key]);
    }
  }

  if (!updates.length) return res.status(400).json({ error: 'No valid fields provided' });

  try {
    params.push(1);
    await pool.query(`UPDATE store SET ${updates.join(', ')} WHERE store_id = ?`, params);
    const [[store]] = await pool.query('SELECT * FROM store WHERE store_id = 1');
    res.json(store);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update store info' });
  }
});

// ─── GET /api/store/team ─────────────────────────────────────────────────────
router.get('/team', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM team_members WHERE is_active = 1 ORDER BY sort_order');
    res.json(rows.map(r => ({
      id:    r.member_id,
      name:  r.full_name,
      role:  r.role,
      photo: r.photo_url,
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch team members' });
  }
});

// ─── POST /api/store/team ─────────────────────────────────────────────────────
router.post('/team', async (req, res) => {
  const { full_name, role, photo_url } = req.body;
  if (!full_name) return res.status(400).json({ error: 'full_name is required' });
  try {
    const [result] = await pool.query(
      'INSERT INTO team_members (full_name, role, photo_url, sort_order) VALUES (?, ?, ?, (SELECT COALESCE(MAX(t2.sort_order), 0) + 1 FROM team_members t2))',
      [full_name, role || '', photo_url || '']
    );
    const [[row]] = await pool.query('SELECT * FROM team_members WHERE member_id = ?', [result.insertId]);
    res.status(201).json(row);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add team member' });
  }
});

// ─── PUT /api/store/team/:id ──────────────────────────────────────────────────
router.put('/team/:id', async (req, res) => {
  const { full_name, role, photo_url } = req.body;
  if (!full_name) return res.status(400).json({ error: 'full_name is required' });
  try {
    await pool.query(
      'UPDATE team_members SET full_name = ?, role = ?, photo_url = ? WHERE member_id = ?',
      [full_name, role || '', photo_url || '', req.params.id]
    );
    const [[row]] = await pool.query('SELECT * FROM team_members WHERE member_id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ error: 'Member not found' });
    res.json(row);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update team member' });
  }
});

// ─── DELETE /api/store/team/:id ───────────────────────────────────────────────
router.delete('/team/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM team_members WHERE member_id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete team member' });
  }
});

// ─── GET /api/store/milestones ────────────────────────────────────────────────
router.get('/milestones', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM milestones ORDER BY sort_order');
    res.json(rows.map(r => ({
      id:          r.milestone_id,
      year:        String(r.milestone_year),
      description: r.description,
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch milestones' });
  }
});

export default router;
