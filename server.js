// server.js — Unity Aid (Real MySQL connection)
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2/promise');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const isProduction = process.env.NODE_ENV === 'production';
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in the environment before starting the server.');
}
if (isProduction && (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_PASS || !process.env.DB_NAME)) {
  throw new Error('Production requires DB_HOST, DB_USER, DB_PASS, and DB_NAME to be configured.');
}
if (isProduction && process.env.DB_SSL !== 'true') {
  throw new Error('Production database connections must use TLS. Set DB_SSL=true.');
}

// ---- Storage for uploads ----
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const extension = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif'
    }[file.mimetype];
    cb(null, `${crypto.randomUUID()}${extension}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error('Upload a JPG, PNG, WEBP, or GIF image.'));
    }
    cb(null, true);
  }
}); // 8MB

function imageUpload(field) {
  const middleware = upload.single(field);
  return (req, res, next) => {
    middleware(req, res, (err) => {
      if (err) {
        console.error('Image upload rejected:', err.message);
        return res.status(400).json({ error: err.message || 'Image upload failed.' });
      }
      next();
    });
  };
}

// ---- Middleware ----
const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: false
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(uploadsDir, {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  }
}));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));

// ---- MySQL pool (promise) ----
const dbSslRejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false';
const dbSsl = process.env.DB_SSL === 'true'
  ? {
      rejectUnauthorized: dbSslRejectUnauthorized,
      ...(process.env.DB_SSL_CA_PATH
        ? { ca: fs.readFileSync(path.resolve(process.env.DB_SSL_CA_PATH), 'utf8') }
        : {})
    }
  : undefined;
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'unity_aid',
  ssl: dbSsl,
  waitForConnections: true,
  connectionLimit: 12,
  queueLimit: 0,
  charset: 'utf8mb4'
});

// quick test on start
(async () => {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    console.log('✅ MySQL pool connected');
  } catch (err) {
    console.error('❌ MySQL connection error:', err.message);
  }
})();

// ---- Helpers ----
function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

function isEnabled(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

// optional auth, attaches req.user (from DB) or null
async function verifyToken(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }
  const token = auth.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const [rows] = await pool.query(
      `SELECT user_id AS id, name, email, role, profile_image
       FROM users
       WHERE user_id = ? AND approval_status = 'Approved'`,
      [decoded.id]
    );
    req.user = rows[0] || null;
  } catch (err) {
    req.user = null;
  }
  next();
}

// strict protector for routes
async function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const token = auth.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const [[user]] = await pool.query(
      'SELECT role, approval_status FROM users WHERE user_id = ?',
      [payload.id]
    );
    if (!user || user.approval_status !== 'Approved') {
      return res.status(403).json({ error: 'Your account is not approved for access.' });
    }
    payload.role = user.role;
    req.authPayload = payload;
    return next();
  } catch (err) {
    console.error('Authentication verification error:', err.message);
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }
    return res.status(503).json({ error: 'Could not verify your account right now.' });
  }
}

async function requireAdmin(req, res, next) {
  try {
    const [[user]] = await pool.query(
      'SELECT role FROM users WHERE user_id = ?',
      [req.authPayload.id]
    );
    if (!user || user.role !== 'Admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    req.authPayload.role = user.role;
    next();
  } catch (err) {
    console.error('Admin authorization error:', err.message);
    res.status(500).json({ error: 'Could not verify administrator access.' });
  }
}

// small helper to safely create notifications
async function createNotification(userId, title, body) {
  if (!userId) return;
  try {
    await pool.query(
      `INSERT INTO notifications (user_id, title, body, \`read\`, created_at)
       SELECT u.user_id, ?, ?, 0, NOW()
       FROM users u
       WHERE u.user_id = ?
         AND COALESCE(
           (SELECT us.notify_push FROM user_settings us WHERE us.user_id = u.user_id),
           1
         ) = 1`,
      [title, body, userId]
    );
  } catch (err) {
    console.error('Notification insert error:', err.message);
  }
}

async function ensureAssignmentConversation(executor, title, participant1, participant2) {
  const [[existing]] = await executor.query(
    `SELECT chat_id FROM chat_conversations
     WHERE title = ?
       AND ((participant1 = ? AND participant2 = ?) OR (participant1 = ? AND participant2 = ?))
     LIMIT 1`,
    [title, participant1, participant2, participant2, participant1]
  );
  if (existing) return existing.chat_id;
  const chatId = `chat-${crypto.randomUUID()}`;
  await executor.query(
    `INSERT INTO chat_conversations
     (chat_id, participant1, participant2, title, created_at, updated_at)
     VALUES (?, ?, ?, ?, NOW(), NOW())`,
    [chatId, participant1, participant2, title]
  );
  return chatId;
}

async function getUserRole(userId) {
  const [[user]] = await pool.query('SELECT role FROM users WHERE user_id = ?', [userId]);
  return user ? user.role : null;
}

async function requireVolunteer(userId, res) {
  const role = await getUserRole(userId);
  if (!role) {
    res.status(401).json({ error: 'Your account is no longer available.' });
    return false;
  }
  if (!['Volunteer', 'Worker'].includes(role)) {
    res.status(403).json({ error: 'Only approved volunteers can accept emergency requests.' });
    return false;
  }
  return true;
}

// ---- Routes ----
// health
app.get('/api/test', async (req, res) => {
  try {
    const [r] = await pool.query('SELECT 1 as ok');
    res.json({ status: 'ok', db: !!r });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// ------------- AUTH -------------
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanName || !cleanEmail || typeof password !== 'string') {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  if (cleanName.length > 120 || cleanEmail.length > 191 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Enter a valid name and email address.' });
  }
  if (password.length < 12 || password.length > 128) {
    return res.status(400).json({ error: 'Use a password between 12 and 128 characters.' });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [[pilot]] = await connection.query(
      'SELECT max_members, max_pending_applications FROM pilot_settings WHERE setting_id = 1 FOR UPDATE'
    );
    if (!pilot) {
      await connection.rollback();
      return res.status(503).json({ error: 'Pilot registration is not configured. Please contact the team.' });
    }

    const [exists] = await connection.query(
      'SELECT user_id, approval_status FROM users WHERE email = ? FOR UPDATE',
      [cleanEmail]
    );
    if (exists.length) {
      await connection.rollback();
      return res.status(409).json({ error: 'An account or application already exists for this email.' });
    }

    const [[{ approvedCount }]] = await connection.query(
      `SELECT COUNT(*) AS approvedCount
       FROM users
       WHERE approval_status = 'Approved' AND role <> 'Admin'`
    );
    if (approvedCount >= pilot.max_members) {
      await connection.rollback();
      return res.status(409).json({ error: 'The pilot has reached its approved-member limit. Please check back later.' });
    }

    const [[{ pendingCount }]] = await connection.query(
      `SELECT COUNT(*) AS pendingCount
       FROM users
       WHERE approval_status = 'Pending' AND role <> 'Admin'`
    );
    if (pendingCount >= pilot.max_pending_applications) {
      await connection.rollback();
      return res.status(409).json({ error: 'The pilot application queue is full. Please try again later.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const uid = `user-${crypto.randomUUID()}`;

    await connection.query(
      `INSERT INTO users
         (user_id, name, email, password_hash, role, approval_status, created_at, is_verified)
       VALUES (?, ?, ?, ?, 'User', 'Pending', NOW(), 0)`,
      [uid, cleanName, cleanEmail, hashed]
    );

    await connection.commit();
    res.status(202).json({
      success: true,
      message: 'Application submitted. You can log in after an administrator approves your account.'
    });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Register error', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An account or application already exists for this email.' });
    }
    res.status(500).json({ error: 'Could not submit your application.' });
  } finally {
    if (connection) connection.release();
  }
});

// login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' ||
      !email.trim() || !password || email.length > 191 || password.length > 1024) {
    return res.status(400).json({ error: 'Enter a valid email address and password.' });
  }

  try {
    const [rows] = await pool.query(
      `SELECT user_id, name, email, password_hash, role, profile_image, approval_status
       FROM users WHERE email = ?`,
      [typeof email === 'string' ? email.trim().toLowerCase() : '']
    );
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.password_hash || '');
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });
    if (user.approval_status !== 'Approved') {
      if (user.approval_status === 'Pending') {
        return res.status(403).json({ error: 'Your application is awaiting administrator approval.' });
      }
      if (user.approval_status === 'Rejected') {
        return res.status(403).json({ error: 'Your pilot application was not approved. Please contact the team.' });
      }
      return res.status(403).json({ error: 'Your account is not currently enabled.' });
    }

    const token = signToken({ id: user.user_id, email: user.email, role: user.role });
    res.json({
      success: true,
      token,
      user: {
        id: user.user_id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profile_image || '/assets/default-avatar.jpg'
      },
      message: 'Login successful'
    });
  } catch (err) {
    console.error('Login error', err);
    res.status(500).json({ error: err.message });
  }
});

// ------------- USER PROFILE -------------
app.get('/api/user/profile', requireAuth, async (req, res) => {
  try {
    const uid = req.authPayload.id;
    const [rows] = await pool.query(
      'SELECT user_id AS id, name, email, phone, skills, availability, role, profile_image, latitude, longitude FROM users WHERE user_id = ?',
      [uid]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json({ user: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/user/location', requireAuth, async (req, res) => {
  const { latitude, longitude } = req.body || {};
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'A valid latitude and longitude are required.' });
  }

  try {
    await pool.query(
      'UPDATE users SET latitude = ?, longitude = ? WHERE user_id = ?',
      [lat, lng, req.authPayload.id]
    );
    res.json({ success: true, message: 'Your location was saved for private matching.' });
  } catch (err) {
    console.error('Save user location error:', err.message);
    res.status(500).json({ error: 'Could not save your location.' });
  }
});

app.delete('/api/user/location', requireAuth, async (req, res) => {
  try {
    await pool.query(
      'UPDATE users SET latitude = NULL, longitude = NULL WHERE user_id = ?',
      [req.authPayload.id]
    );
    res.json({ success: true, message: 'Your saved location was removed.' });
  } catch (err) {
    console.error('Remove user location error:', err.message);
    res.status(500).json({ error: 'Could not remove your saved location.' });
  }
});

app.put('/api/user/profile', requireAuth, imageUpload('profile_image'), async (req, res) => {
  try {
    const uid = req.authPayload.id;
    const body = req.body || {};
    let profile_image = null;
    if (req.file) profile_image = '/uploads/' + path.basename(req.file.path);

    const updates = [];
    const params = [];
    const fields = [
      { key: 'name', column: 'name', maxLength: 120, required: true },
      { key: 'phone', column: 'phone', maxLength: 32 },
      { key: 'skills', column: 'skills', maxLength: 16000 },
      { key: 'availability', column: 'availability', maxLength: 100 }
    ];

    for (const field of fields) {
      if (!Object.prototype.hasOwnProperty.call(body, field.key)) continue;
      const value = typeof body[field.key] === 'string' ? body[field.key].trim() : '';
      if (field.required && !value) {
        return res.status(400).json({ error: 'Name is required.' });
      }
      if (value.length > field.maxLength) {
        return res.status(400).json({ error: `${field.key} must be ${field.maxLength} characters or fewer.` });
      }
      updates.push(`${field.column} = ?`);
      params.push(value || null);
    }

    if (profile_image) { updates.push('profile_image = ?'); params.push(profile_image); }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No profile changes were submitted.' });
    }

    params.push(uid);
    await pool.query(`UPDATE users SET ${updates.join(', ')} WHERE user_id = ?`, params);

    const [userRow] = await pool.query(
      'SELECT user_id AS id, name, email, phone, skills, availability, role, profile_image FROM users WHERE user_id = ?',
      [uid]
    );

    res.json({ message: 'Profile updated', user: userRow[0] });
  } catch (err) {
    console.error('Profile update error', err);
    res.status(500).json({ error: err.message });
  }
});

// ------------- USER SETTINGS -------------
// Table suggestion (MySQL):
// CREATE TABLE user_settings (
//   user_id VARCHAR(64) PRIMARY KEY,
//   show_on_map TINYINT(1) DEFAULT 0,
//   notify_email TINYINT(1) DEFAULT 0,
//   notify_push TINYINT(1) DEFAULT 1,
//   theme VARCHAR(20) DEFAULT 'system',
//   updated_at DATETIME NOT NULL
// );
app.get('/api/user/settings', requireAuth, async (req, res) => {
  try {
    const uid = req.authPayload.id;
    const [[row]] = await pool.query(
      'SELECT show_on_map, notify_email, notify_push, theme FROM user_settings WHERE user_id = ?',
      [uid]
    );

    if (!row) {
      // default values if no row yet
      return res.json({
        settings: {
          show_on_map: 0,
          notify_email: 0,
          notify_push: 1,
          theme: 'dark'
        }
      });
    }

    res.json({ settings: row });
  } catch (err) {
    console.error('Get settings error', err);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/user/settings', requireAuth, async (req, res) => {
  try {
    const uid = req.authPayload.id;
    const {
      show_on_map = 0,
      notify_email = 0,
      notify_push = 1,
      theme = 'dark'
    } = req.body || {};

    await pool.query(
      `INSERT INTO user_settings (user_id, show_on_map, notify_email, notify_push, theme, updated_at)
       VALUES (?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE 
         show_on_map = VALUES(show_on_map),
         notify_email = VALUES(notify_email),
         notify_push = VALUES(notify_push),
         theme = VALUES(theme),
         updated_at = NOW()`,
      [
        uid,
        show_on_map ? 1 : 0,
        notify_email ? 1 : 0,
        notify_push ? 1 : 0,
        theme || 'dark'
      ]
    );

    res.json({ success: true, message: 'Settings updated' });
  } catch (err) {
    console.error('Update settings error', err);
    res.status(500).json({ error: err.message });
  }
});

// ------------- REQUESTS (emergency_request) -------------
app.get('/api/requests', verifyToken, async (req, res) => {
  const requestedStatus = req.query.status;
  if (requestedStatus && !['Open', 'Pending'].includes(requestedStatus)) {
    return res.status(400).json({ error: 'Only open requests are available on the community board.' });
  }

  try {
    const [rows] = await pool.query(
      `SELECT er.req_id AS id,
              er.category,
              er.description,
              'Area shared privately' AS location,
              er.urgency_level,
              er.status,
              er.created_at,
              CASE
                WHEN viewer.latitude IS NOT NULL AND viewer.longitude IS NOT NULL
                 AND er.req_lat IS NOT NULL AND er.req_lng IS NOT NULL
                THEN ROUND(6371 * ACOS(LEAST(1, GREATEST(-1,
                  COS(RADIANS(viewer.latitude)) * COS(RADIANS(er.req_lat)) *
                  COS(RADIANS(er.req_lng) - RADIANS(viewer.longitude)) +
                  SIN(RADIANS(viewer.latitude)) * SIN(RADIANS(er.req_lat))
                ))), 1)
                ELSE NULL
              END AS distance_km
       FROM emergency_request er
       LEFT JOIN users viewer ON viewer.user_id = ?
       WHERE er.status = 'Pending'
         AND (? IS NULL OR NOT EXISTS (
           SELECT 1 FROM blocked_users b
           WHERE (b.user_id = ? AND b.blocked_user_id = er.user_id)
              OR (b.user_id = er.user_id AND b.blocked_user_id = ?)
         ))
       ORDER BY CASE er.urgency_level
                  WHEN 'Critical' THEN 0
                  WHEN 'High' THEN 1
                  WHEN 'Medium' THEN 2
                  ELSE 3
                END,
                er.created_at DESC
       LIMIT 200`,
      [req.user ? req.user.id : null, req.user ? req.user.id : null,
        req.user ? req.user.id : null, req.user ? req.user.id : null]
    );
    res.json(rows);
  } catch (err) {
    console.error('Get community requests error:', err.message);
    res.status(500).json({ error: 'Could not load open help requests.' });
  }
});

app.get('/api/requests/mine', requireAuth, async (req, res) => {
  const uid = req.authPayload.id;
  try {
    const [rows] = await pool.query(
      `SELECT er.req_id AS id,
              er.category,
              er.description,
              er.location_text AS location,
              er.req_lat AS lat,
              er.req_lng AS lng,
              er.urgency_level,
              er.status,
              er.created_at,
              er.assigned_at,
              er.resolved_at,
              er.user_id = ? AS is_owner,
              er.volunteer_id = ? AS is_helper,
              owner.name AS owner_name,
              helper.name AS helper_name,
              CASE
                WHEN er.user_id = ? THEN er.contact_number
                WHEN er.volunteer_id = ? AND er.share_contact = 1 THEN er.contact_number
                ELSE NULL
              END AS contact_number,
              (SELECT cc.chat_id
               FROM chat_conversations cc
               WHERE cc.title = CONCAT('Request ', er.req_id)
                 AND ((cc.participant1 = er.user_id AND cc.participant2 = er.volunteer_id)
                   OR (cc.participant2 = er.user_id AND cc.participant1 = er.volunteer_id))
               LIMIT 1) AS chat_id
       FROM emergency_request er
       JOIN users owner ON owner.user_id = er.user_id
       LEFT JOIN users helper ON helper.user_id = er.volunteer_id
       WHERE er.user_id = ? OR er.volunteer_id = ?
       ORDER BY er.created_at DESC
       LIMIT 100`,
      [uid, uid, uid, uid, uid, uid]
    );
    res.json({ requests: rows });
  } catch (err) {
    console.error('Get personal request history error:', err.message);
    res.status(500).json({ error: 'Could not load your request history.' });
  }
});

app.get('/api/requests/:id/updates', requireAuth, async (req, res) => {
  const uid = req.authPayload.id;
  try {
    const [[request]] = await pool.query(
      'SELECT user_id, volunteer_id FROM emergency_request WHERE req_id = ?',
      [req.params.id]
    );
    if (!request) return res.status(404).json({ error: 'Request not found.' });
    if (request.user_id !== uid && request.volunteer_id !== uid) {
      return res.status(403).json({ error: 'Only the requester and assigned helper can view this timeline.' });
    }

    const [updates] = await pool.query(
      `SELECT ru.status, ru.note, ru.created_at, u.name AS actor_name
       FROM request_updates ru
       LEFT JOIN users u ON u.user_id = ru.actor_id
       WHERE ru.req_id = ?
       ORDER BY ru.created_at ASC`,
      [req.params.id]
    );
    res.json({ updates });
  } catch (err) {
    console.error('Get request updates error:', err.message);
    res.status(500).json({ error: 'Could not load request updates.' });
  }
});

app.post('/api/requests', requireAuth, imageUpload('image'), async (req, res) => {
  const uid = req.authPayload.id;
  const {
    category, urgency_level, location, description, lat, lng, contact_number, share_contact,
    show_in_previous_works, previous_work_summary
  } = req.body || {};
  const sharePreviousWork = isEnabled(show_in_previous_works);
  const publicSummary = String(previous_work_summary || '').trim();
  const allowedUrgencies = ['Critical', 'High', 'Medium', 'Low'];
  const reqLat = lat === undefined || lat === '' ? null : Number(lat);
  const reqLng = lng === undefined || lng === '' ? null : Number(lng);

  if (!category || !description || !location || !allowedUrgencies.includes(urgency_level)) {
    return res.status(400).json({ error: 'Choose a need, location, description, and urgency before submitting.' });
  }
  if (String(category).length > 100 || String(location).length > 255 || String(description).length > 5000) {
    return res.status(400).json({ error: 'Some request details are too long. Please shorten them and try again.' });
  }
  if (sharePreviousWork && (publicSummary.length < 20 || publicSummary.length > 500)) {
    return res.status(400).json({ error: 'Provide a public story summary between 20 and 500 characters, or leave sharing off.' });
  }
  if ((reqLat !== null && (!Number.isFinite(reqLat) || reqLat < -90 || reqLat > 90)) ||
      (reqLng !== null && (!Number.isFinite(reqLng) || reqLng < -180 || reqLng > 180)) ||
      ((reqLat === null) !== (reqLng === null))) {
    return res.status(400).json({ error: 'The map location is invalid. Please choose a location again.' });
  }

  const reqId = `req-${crypto.randomUUID()}`;
  const imageUrl = req.file ? `/uploads/${path.basename(req.file.path)}` : null;
  const safePhone = contact_number && share_contact === 'true'
    ? String(contact_number).trim().slice(0, 32)
    : null;

  try {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query(
        `INSERT INTO emergency_request
           (req_id, user_id, category, description, location_text, req_lat, req_lng,
            urgency_level, status, contact_number, share_contact, image_url,
            show_in_previous_works, previous_work_summary, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?, ?, NOW())`,
        [reqId, uid, category, description, location, reqLat, reqLng, urgency_level,
          safePhone, safePhone ? 1 : 0, imageUrl, sharePreviousWork ? 1 : 0,
          sharePreviousWork ? publicSummary : null]
      );
      await connection.query(
        `INSERT INTO request_updates (update_id, req_id, actor_id, status, note, created_at)
         VALUES (?, ?, ?, 'Pending', 'Request shared with the community.', NOW())`,
        [`update-${crypto.randomUUID()}`, reqId, uid]
      );
      await connection.commit();
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }

    res.status(201).json({ success: true, reqId, message: 'Request shared with the community.' });
  } catch (err) {
    console.error('Create request error:', err.message);
    res.status(500).json({ error: 'Could not submit your request. Please try again.' });
  }
});

async function acceptRequest(req, res) {
  const uid = req.authPayload.id;
  const reqId = req.params.id;
  let connection;
  let request;
  let chatId;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [[helper]] = await connection.query('SELECT role FROM users WHERE user_id = ?', [uid]);
    if (!helper) {
      await connection.rollback();
      return res.status(401).json({ error: 'Your account is no longer available.' });
    }
    if (!['Volunteer', 'Worker'].includes(helper.role)) {
      await connection.rollback();
      return res.status(403).json({ error: 'Only approved volunteers can accept emergency requests.' });
    }

    [[request]] = await connection.query(
      'SELECT req_id, user_id, category, status FROM emergency_request WHERE req_id = ? FOR UPDATE',
      [reqId]
    );
    if (!request) {
      await connection.rollback();
      return res.status(404).json({ error: 'Request not found.' });
    }
    if (request.user_id === uid) {
      await connection.rollback();
      return res.status(403).json({ error: 'You cannot accept your own request.' });
    }
    const [[blocked]] = await connection.query(
      `SELECT 1 FROM blocked_users
       WHERE (user_id = ? AND blocked_user_id = ?)
          OR (user_id = ? AND blocked_user_id = ?)
       LIMIT 1`,
      [uid, request.user_id, request.user_id, uid]
    );
    if (blocked) {
      await connection.rollback();
      return res.status(403).json({ error: 'This request cannot be accepted because one account has blocked the other.' });
    }
    if (request.status !== 'Pending') {
      await connection.rollback();
      return res.status(409).json({ error: 'This request has already been accepted or closed.' });
    }

    chatId = `chat-${crypto.randomUUID()}`;
    await connection.query(
      `UPDATE emergency_request SET status = 'Assigned', volunteer_id = ?, assigned_at = NOW()
       WHERE req_id = ? AND status = 'Pending'`,
      [uid, reqId]
    );
    await connection.query(
      `INSERT INTO chat_conversations
         (chat_id, participant1, participant2, title, created_at, updated_at)
       VALUES (?, ?, ?, ?, NOW(), NOW())`,
      [chatId, request.user_id, uid, `Request ${reqId}`]
    );
    await connection.query(
      `INSERT INTO request_updates (update_id, req_id, actor_id, status, note, created_at)
       VALUES (?, ?, ?, 'Assigned', 'An approved volunteer accepted this request.', NOW())`,
      [`update-${crypto.randomUUID()}`, reqId, uid]
    );
    await connection.commit();
  } catch (err) {
    if (connection) await connection.rollback();
    throw err;
  } finally {
    if (connection) connection.release();
  }

  await createNotification(request.user_id, 'A volunteer accepted your request', 'Open your request updates to message your helper and coordinate safely.');
  res.json({ success: true, chatId, message: 'Request accepted. You can now coordinate with the requester.' });
}

app.put('/api/requests/accept/:id', requireAuth, async (req, res) => {
  try {
    await acceptRequest(req, res);
  } catch (err) {
    console.error('Accept request error:', err.message);
    if (!res.headersSent) res.status(500).json({ error: 'Could not accept this request. Please try again.' });
  }
});

app.post('/api/requests/accept/:id', requireAuth, async (req, res) => {
  try {
    await acceptRequest(req, res);
  } catch (err) {
    console.error('Accept request error:', err.message);
    if (!res.headersSent) res.status(500).json({ error: 'Could not accept this request. Please try again.' });
  }
});

app.put('/api/requests/:id/status', requireAuth, async (req, res) => {
  const uid = req.authPayload.id;
  const { action } = req.body || {};
  let connection;
  let request;
  let nextStatus;
  let recipientId;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    [[request]] = await connection.query(
      'SELECT req_id, user_id, volunteer_id, category, status FROM emergency_request WHERE req_id = ? FOR UPDATE',
      [req.params.id]
    );
    if (!request) {
      await connection.rollback();
      return res.status(404).json({ error: 'Request not found.' });
    }

    if (action === 'complete') {
      if (request.volunteer_id !== uid) {
        await connection.rollback();
        return res.status(403).json({ error: 'Only the assigned helper can mark this request as done.' });
      }
      if (request.status !== 'Assigned') {
        await connection.rollback();
        return res.status(409).json({ error: 'This request is not awaiting volunteer work.' });
      }
      nextStatus = 'Awaiting Confirmation';
      recipientId = request.user_id;
    } else if (action === 'resolve') {
      if (request.user_id !== uid) {
        await connection.rollback();
        return res.status(403).json({ error: 'Only the requester can confirm resolution.' });
      }
      if (request.status !== 'Awaiting Confirmation') {
        await connection.rollback();
        return res.status(409).json({ error: 'Your helper must mark the request done before you confirm it.' });
      }
      nextStatus = 'Resolved';
      recipientId = request.volunteer_id;
    } else if (action === 'cancel') {
      if (request.user_id !== uid) {
        await connection.rollback();
        return res.status(403).json({ error: 'Only the requester can cancel this request.' });
      }
      if (request.status !== 'Pending') {
        await connection.rollback();
        return res.status(409).json({ error: 'Only open requests can be cancelled.' });
      }
      nextStatus = 'Cancelled';
    } else {
      await connection.rollback();
      return res.status(400).json({ error: 'Choose complete, resolve, or cancel.' });
    }

    const timestampColumn = nextStatus === 'Resolved' ? ', resolved_at = NOW()' : '';
    await connection.query(
      `UPDATE emergency_request SET status = ?${timestampColumn} WHERE req_id = ?`,
      [nextStatus, req.params.id]
    );
    await connection.query(
      `INSERT INTO request_updates (update_id, req_id, actor_id, status, note, created_at)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [`update-${crypto.randomUUID()}`, req.params.id, uid, nextStatus, null]
    );
    await connection.commit();

    if (recipientId) {
      const notice = nextStatus === 'Awaiting Confirmation'
        ? 'Your helper marked the request complete. Please confirm whether your need was resolved.'
        : 'The requester confirmed this request was resolved. Thank you for helping.';
      await createNotification(recipientId, `Request ${nextStatus.toLowerCase()}`, notice);
    }
    res.json({ success: true, status: nextStatus });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Update request status error:', err.message);
    if (!res.headersSent) res.status(500).json({ error: 'Could not update this request. Please try again.' });
  } finally {
    if (connection) connection.release();
  }
});



// ------------- JOBS (community_job) -------------
app.get('/api/jobs', verifyToken, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT j.job_id AS id, j.title, j.description, j.category,
             j.value_amount AS value,
             j.duration_estimate, j.status, j.posted_at,
             j.poster_id = ? AS is_mine,
             j.worker_id = ? AS is_worker,
             CASE
               WHEN j.poster_id = ? OR j.worker_id = ? THEN j.location_text
               ELSE 'Area shared privately'
             END AS location,
             CASE
               WHEN viewer.latitude IS NOT NULL AND viewer.longitude IS NOT NULL
                 AND j.job_lat IS NOT NULL AND j.job_lng IS NOT NULL
               THEN ROUND(6371 * ACOS(LEAST(1, GREATEST(-1,
                 COS(RADIANS(viewer.latitude)) * COS(RADIANS(j.job_lat)) *
                 COS(RADIANS(j.job_lng) - RADIANS(viewer.longitude)) +
                 SIN(RADIANS(viewer.latitude)) * SIN(RADIANS(j.job_lat))
               ))), 1)
               ELSE NULL
             END AS distance_km,
             (SELECT cc.chat_id FROM chat_conversations cc
              WHERE cc.title = CONCAT('Job ', j.job_id)
                AND ((cc.participant1 = j.poster_id AND cc.participant2 = j.worker_id)
                  OR (cc.participant2 = j.poster_id AND cc.participant1 = j.worker_id))
              LIMIT 1) AS chat_id
      FROM community_job j
      LEFT JOIN users viewer ON viewer.user_id = ?
      WHERE (? IS NULL OR NOT EXISTS (
        SELECT 1 FROM blocked_users b
        WHERE (b.user_id = ? AND b.blocked_user_id = j.poster_id)
           OR (b.user_id = j.poster_id AND b.blocked_user_id = ?)
      ))
      ORDER BY j.posted_at DESC
      LIMIT 200
    `, [
      req.user ? req.user.id : null,
      req.user ? req.user.id : null,
      req.user ? req.user.id : null,
      req.user ? req.user.id : null,
      req.user ? req.user.id : null,
      req.user ? req.user.id : null,
      req.user ? req.user.id : null,
      req.user ? req.user.id : null
    ]);
    res.json(rows);
  } catch (err) {
    console.error('Get community jobs error:', err.message);
    res.status(500).json({ error: 'Could not load community jobs.' });
  }
});

app.get('/api/community/previous-works', async (req, res) => {
  try {
    const [works] = await pool.query(
      `SELECT completed_work.id, completed_work.title, completed_work.description,
              completed_work.work_type, completed_work.image_url, completed_work.completed_at
       FROM (
         SELECT er.req_id AS id, 'Community help request' AS title,
                er.previous_work_summary AS description,
                'request' AS work_type, er.image_url, er.resolved_at AS completed_at
         FROM emergency_request er
         WHERE er.status = 'Resolved'
           AND er.show_in_previous_works = 1
           AND er.previous_work_summary IS NOT NULL
           AND CHAR_LENGTH(TRIM(er.previous_work_summary)) >= 20
           AND er.resolved_at IS NOT NULL
         UNION ALL
         SELECT j.job_id AS id, 'Community task' AS title, j.previous_work_summary AS description,
                'job' AS work_type, j.image_url, j.completed_at
         FROM community_job j
         WHERE j.status = 'Completed'
           AND j.show_in_previous_works = 1
           AND j.previous_work_summary IS NOT NULL
           AND CHAR_LENGTH(TRIM(j.previous_work_summary)) >= 20
           AND j.completed_at IS NOT NULL
       ) AS completed_work
       ORDER BY completed_work.completed_at DESC
       LIMIT 6`
    );
    res.json({ works });
  } catch (err) {
    console.error('Get previous works error:', err.message);
    res.status(500).json({ error: 'Could not load previous community work.' });
  }
});

app.post('/api/jobs', requireAuth, imageUpload('image'), async (req, res) => {
  try {
    const uid = req.authPayload.id;
    const {
      title, category, value, location, description, duration_estimate, show_in_previous_works,
      previous_work_summary
    } = req.body || {};
    const sharePreviousWork = isEnabled(show_in_previous_works);
    const publicSummary = String(previous_work_summary || '').trim();
    if (!title || !category || !location || !description) {
      return res.status(400).json({ error: 'Add a title, category, location, and task description.' });
    }
    if ([title, category, location, description].some((value) => String(value).length > 5000) ||
        (duration_estimate && String(duration_estimate).length > 100)) {
      return res.status(400).json({ error: 'Some job details are too long. Please shorten them.' });
    }
    if (sharePreviousWork && (publicSummary.length < 20 || publicSummary.length > 500)) {
      return res.status(400).json({ error: 'Provide a public story summary between 20 and 500 characters, or leave sharing off.' });
    }
    const jobId = `job-${crypto.randomUUID()}`;
    const imageUrl = req.file ? `/uploads/${path.basename(req.file.path)}` : null;
    const [[poster]] = await pool.query('SELECT latitude, longitude FROM users WHERE user_id = ?', [uid]);

    await pool.query(
      `INSERT INTO community_job
         (job_id, poster_id, title, description, category, value_amount, location_text,
          job_lat, job_lng, duration_estimate, image_url, show_in_previous_works,
          previous_work_summary, status, posted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open', NOW())`,
      [jobId, uid, title, description, category, value || 0, location,
        poster && poster.latitude, poster && poster.longitude, duration_estimate || null,
        imageUrl, sharePreviousWork ? 1 : 0, sharePreviousWork ? publicSummary : null]
    );

    res.status(201).json({ success: true, jobId, message: 'Job posted' });
  } catch (err) {
    console.error('Create job error', err);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/jobs/accept/:id', requireAuth, async (req, res) => {
  const uid = req.authPayload.id;
  let connection;
  let job;
  let chatId;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    [[job]] = await connection.query(
      'SELECT job_id, poster_id, title, status FROM community_job WHERE job_id = ? FOR UPDATE',
      [req.params.id]
    );
    if (!job) {
      await connection.rollback();
      return res.status(404).json({ error: 'Community job not found.' });
    }
    if (job.poster_id === uid) {
      await connection.rollback();
      return res.status(403).json({ error: 'You cannot accept a job you posted.' });
    }
    const [[blocked]] = await connection.query(
      `SELECT 1 FROM blocked_users
       WHERE (user_id = ? AND blocked_user_id = ?)
          OR (user_id = ? AND blocked_user_id = ?)
       LIMIT 1`,
      [uid, job.poster_id, job.poster_id, uid]
    );
    if (blocked) {
      await connection.rollback();
      return res.status(403).json({ error: 'This task cannot be accepted because one account has blocked the other.' });
    }
    if (job.status !== 'Open') {
      await connection.rollback();
      return res.status(409).json({ error: 'This job has already been taken or closed.' });
    }

    chatId = `chat-${crypto.randomUUID()}`;
    await connection.query(
      `UPDATE community_job SET status = 'Assigned', worker_id = ?, assigned_at = NOW()
       WHERE job_id = ? AND status = 'Open'`,
      [uid, req.params.id]
    );
    await connection.query(
      `INSERT INTO chat_conversations
         (chat_id, participant1, participant2, title, created_at, updated_at)
       VALUES (?, ?, ?, ?, NOW(), NOW())`,
      [chatId, job.poster_id, uid, `Job ${req.params.id}`]
    );
    await connection.query(
      `INSERT INTO community_job_updates (update_id, job_id, actor_id, status, note, created_at)
       VALUES (?, ?, ?, 'Assigned', 'A community member accepted this task.', NOW())`,
      [`update-${crypto.randomUUID()}`, req.params.id, uid]
    );
    await connection.commit();
    await createNotification(job.poster_id, 'Someone accepted your community task', 'Open your community jobs to message the helper and agree on the details.');
    res.json({ success: true, chatId, message: 'Job accepted. You can now coordinate with the poster.' });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Accept job error:', err.message);
    if (!res.headersSent) res.status(500).json({ error: 'Could not accept this job.' });
  } finally {
    if (connection) connection.release();
  }
});

app.put('/api/jobs/:id/status', requireAuth, async (req, res) => {
  const uid = req.authPayload.id;
  const { action } = req.body || {};
  let connection;
  let job;
  let nextStatus;
  let recipientId;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    [[job]] = await connection.query(
      'SELECT job_id, poster_id, worker_id, title, status FROM community_job WHERE job_id = ? FOR UPDATE',
      [req.params.id]
    );
    if (!job) {
      await connection.rollback();
      return res.status(404).json({ error: 'Community job not found.' });
    }
    if (action === 'complete') {
      if (job.worker_id !== uid || job.status !== 'Assigned') {
        await connection.rollback();
        return res.status(403).json({ error: 'Only the assigned helper can mark this active task as done.' });
      }
      nextStatus = 'Awaiting Confirmation';
      recipientId = job.poster_id;
    } else if (action === 'confirm') {
      if (job.poster_id !== uid || job.status !== 'Awaiting Confirmation') {
        await connection.rollback();
        return res.status(403).json({ error: 'Only the task poster can confirm completed work.' });
      }
      nextStatus = 'Completed';
      recipientId = job.worker_id;
    } else if (action === 'cancel') {
      if (job.poster_id !== uid || job.status !== 'Open') {
        await connection.rollback();
        return res.status(403).json({ error: 'Only the poster can cancel an open task.' });
      }
      nextStatus = 'Cancelled';
    } else {
      await connection.rollback();
      return res.status(400).json({ error: 'Choose complete, confirm, or cancel.' });
    }

    const completedAt = nextStatus === 'Completed' ? ', completed_at = NOW()' : '';
    await connection.query(
      `UPDATE community_job SET status = ?${completedAt} WHERE job_id = ?`,
      [nextStatus, req.params.id]
    );
    await connection.query(
      `INSERT INTO community_job_updates (update_id, job_id, actor_id, status, note, created_at)
       VALUES (?, ?, ?, ?, NULL, NOW())`,
      [`update-${crypto.randomUUID()}`, req.params.id, uid, nextStatus]
    );
    await connection.commit();
    if (recipientId) {
      await createNotification(
        recipientId,
        `Community task ${nextStatus.toLowerCase()}`,
        nextStatus === 'Awaiting Confirmation'
          ? 'The helper marked this task complete. Please confirm the work with them.'
          : 'The task poster confirmed the work was completed. Thank you for showing up.'
      );
    }
    res.json({ success: true, status: nextStatus });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Update community job status error:', err.message);
    if (!res.headersSent) res.status(500).json({ error: 'Could not update this community task.' });
  } finally {
    if (connection) connection.release();
  }
});

// ------------- RESOURCES -------------
app.get('/api/resources', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT resource_id, name, type, hotline, address, latitude, longitude, status, created_at, 
             additional_phone, contact_person, operating_hours, notes
      FROM emergency_resource
      ORDER BY created_at DESC
    `);
    res.json({ success: true, resources: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin add resource
app.post('/api/admin/resources', requireAuth, requireAdmin, async (req, res) => {
  const { name, type, hotline, address, latitude, longitude, contact_person, additional_phone,
    status, operating_hours, notes } = req.body || {};
  const lat = latitude === '' || latitude == null ? null : Number(latitude);
  const lng = longitude === '' || longitude == null ? null : Number(longitude);
  if (!String(name || '').trim() || !String(type || '').trim() ||
      String(name).length > 200 || String(type).length > 100 ||
      String(hotline || '').length > 64 || String(address || '').length > 255 ||
      String(contact_person || '').length > 120 || String(additional_phone || '').length > 64 ||
      String(status || '').length > 32 || String(operating_hours || '').length > 255) {
    return res.status(400).json({ error: 'Check the required resource name/type and field lengths.' });
  }
  if ((lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) ||
      (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) ||
      ((lat === null) !== (lng === null))) {
    return res.status(400).json({ error: 'Enter a valid latitude and longitude together.' });
  }
  if (status && !['Available', 'Busy', 'Full', 'Closed'].includes(status)) {
    return res.status(400).json({ error: 'Choose a valid resource status.' });
  }

  try {
    const resourceId = `res-${crypto.randomUUID()}`;
    await pool.query(
      `INSERT INTO emergency_resource
       (resource_id, name, type, hotline, address, latitude, longitude, contact_person,
        additional_phone, status, operating_hours, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [resourceId, String(name).trim(), String(type).trim(), hotline || null, address || null,
        lat, lng, contact_person || null, additional_phone || null, status || 'Available',
        operating_hours || null, notes || null]
    );
    res.status(201).json({ success: true, message: 'Resource added.', resourceId });
  } catch (err) {
    console.error('Create admin resource error:', err.message);
    res.status(500).json({ error: 'Could not add this resource.' });
  }
});

app.get('/api/admin/resources', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [resources] = await pool.query(
      `SELECT resource_id AS id, name, type, hotline, address, latitude, longitude,
              contact_person, additional_phone, status, operating_hours, notes, created_at
       FROM emergency_resource ORDER BY created_at DESC LIMIT 500`
    );
    res.json({ resources });
  } catch (err) {
    console.error('Get admin resources error:', err.message);
    res.status(500).json({ error: 'Could not load resources.' });
  }
});

app.put('/api/admin/resources/:resourceId', requireAuth, requireAdmin, async (req, res) => {
  const { name, type, hotline, address, latitude, longitude, contact_person, additional_phone,
    status, operating_hours, notes } = req.body || {};
  const lat = latitude === '' || latitude == null ? null : Number(latitude);
  const lng = longitude === '' || longitude == null ? null : Number(longitude);
  if (!String(name || '').trim() || !String(type || '').trim() ||
      String(name).length > 200 || String(type).length > 100 ||
      String(hotline || '').length > 64 || String(address || '').length > 255 ||
      String(contact_person || '').length > 120 || String(additional_phone || '').length > 64 ||
      String(operating_hours || '').length > 255) {
    return res.status(400).json({ error: 'Resource name and type are required.' });
  }
  if ((lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) ||
      (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) ||
      ((lat === null) !== (lng === null)) ||
      !['Available', 'Busy', 'Full', 'Closed'].includes(status)) {
    return res.status(400).json({ error: 'Enter valid coordinates and resource status.' });
  }
  try {
    const [[existing]] = await pool.query(
      'SELECT resource_id FROM emergency_resource WHERE resource_id = ?',
      [req.params.resourceId]
    );
    if (!existing) return res.status(404).json({ error: 'Resource not found.' });
    await pool.query(
      `UPDATE emergency_resource
       SET name = ?, type = ?, hotline = ?, address = ?, latitude = ?, longitude = ?,
           contact_person = ?, additional_phone = ?, status = ?, operating_hours = ?, notes = ?
       WHERE resource_id = ?`,
      [String(name).trim(), String(type).trim(), hotline || null, address || null, lat, lng,
        contact_person || null, additional_phone || null, status, operating_hours || null,
        notes || null, req.params.resourceId]
    );
    res.json({ success: true, message: 'Resource updated.' });
  } catch (err) {
    console.error('Update admin resource error:', err.message);
    res.status(500).json({ error: 'Could not update this resource.' });
  }
});

app.delete('/api/admin/resources/:resourceId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM emergency_resource WHERE resource_id = ?',
      [req.params.resourceId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Resource not found.' });
    res.json({ success: true, message: 'Resource deleted.' });
  } catch (err) {
    console.error('Delete admin resource error:', err.message);
    res.status(500).json({ error: 'Could not delete this resource.' });
  }
});

// ------------- VOLUNTEER APPLICATIONS (User → Pending) -------------
app.get('/api/volunteer/my-application', requireAuth, async (req, res) => {
  try {
    const [[application]] = await pool.query(
      `SELECT app_id, desired_role, contact_name, organization_name, location_text,
              skills, availability, experience, motivation, status, review_note,
              created_at, reviewed_at
       FROM volunteer_application
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 1`,
      [req.authPayload.id]
    );
    res.json({ application: application || null });
  } catch (err) {
    console.error('Get volunteer application error:', err.message);
    res.status(500).json({ error: 'Could not load your volunteer application.' });
  }
});

app.post('/api/volunteer/apply', requireAuth, async (req, res) => {
  const {
    helper_type,
    desired_role,
    contact_name,
    organization_name,
    location,
    skills,
    availability,
    experience,
    motivation,
    consent
  } = req.body || {};
  const applicationRole = desired_role || helper_type;
  const allowedApplicationRoles = ['Individual Volunteer', 'NGO / Organization', 'Donor'];
  const cleanContactName = String(contact_name || '').trim();
  const cleanOrganizationName = String(organization_name || '').trim();
  const cleanLocation = String(location || '').trim();
  const cleanSkills = String(skills || '').trim();
  const cleanAvailability = String(availability || '').trim();
  const cleanExperience = String(experience || '').trim();
  const cleanMotivation = String(motivation || '').trim();
  if (!allowedApplicationRoles.includes(applicationRole) ||
      !cleanContactName || cleanContactName.length > 120 ||
      (applicationRole === 'NGO / Organization' && !cleanOrganizationName) ||
      cleanOrganizationName.length > 200 ||
      !cleanLocation || cleanLocation.length > 255 ||
      !cleanSkills || cleanSkills.length > 3000 ||
      !['On call', 'Weekdays', 'Weekends', 'Evenings only', 'Occasionally', 'One-time donation']
        .includes(cleanAvailability) ||
      cleanExperience.length > 3000 ||
      cleanMotivation.length < 20 || cleanMotivation.length > 3000 ||
      consent !== true) {
    return res.status(400).json({ error: 'Complete the required fields, motivation, and safety consent before applying.' });
  }

  let connection;
  try {
    const uid = req.authPayload.id;
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [[applicant]] = await connection.query(
      'SELECT role FROM users WHERE user_id = ? FOR UPDATE',
      [uid]
    );
    if (!applicant) {
      await connection.rollback();
      return res.status(401).json({ error: 'Your account is no longer available.' });
    }
    if (['Admin', 'Volunteer', 'Worker', 'NGO', 'Donor'].includes(applicant.role)) {
      await connection.rollback();
      return res.status(409).json({ error: 'Your account already has an approved helper or partner role.' });
    }
    const [existingApplications] = await connection.query(
      `SELECT app_id FROM volunteer_application
       WHERE user_id = ? AND status = 'Pending'
       FOR UPDATE`,
      [uid]
    );
    if (existingApplications.length) {
      await connection.rollback();
      return res.status(409).json({ error: 'You already have an application waiting for review.' });
    }

    const appId = `app-${crypto.randomUUID()}`;
    await connection.query(
      `INSERT INTO volunteer_application
       (app_id, user_id, desired_role, contact_name, organization_name, location_text,
        skills, availability, experience, motivation, consent_at, document_url, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NULL, 'Pending', NOW())`,
      [appId, uid, applicationRole, cleanContactName, cleanOrganizationName || null,
        cleanLocation, cleanSkills, cleanAvailability, cleanExperience || null, cleanMotivation]
    );
    const [admins] = await connection.query(
      "SELECT user_id FROM users WHERE role = 'Admin' AND approval_status = 'Approved'"
    );
    await connection.commit();

    await Promise.all(admins.map((admin) => createNotification(
      admin.user_id,
      'New community support application',
      'A community member has submitted a volunteer, organization, or donor application for review.'
    )));

    res.status(201).json({
      success: true,
      applicationId: appId,
      message: 'Application submitted. Pending admin review.'
    });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Volunteer application submission error:', err.message);
    res.status(500).json({ error: 'Could not submit your application.' });
  } finally {
    if (connection) connection.release();
  }
});


// ------------- MAP DATA -------------
app.get('/api/config/maps', (req, res) => {
  res.json({ mapsApiKey: process.env.GOOGLE_MAPS_API_KEY || null });
});

app.get('/api/map/data', async (req, res) => {
  try {
    const [requests] = await pool.query(
      `SELECT req_id AS id, category, 'Area shared privately' AS location,
              ROUND(req_lat, 2) AS lat, ROUND(req_lng, 2) AS lng,
              urgency_level, status, created_at
       FROM emergency_request
       WHERE req_lat IS NOT NULL AND req_lng IS NOT NULL AND status = 'Pending'`
    );
    const [resources] = await pool.query(
      `SELECT resource_id AS id, name, type, hotline, address, latitude AS lat, longitude AS lng 
       FROM emergency_resource 
       WHERE latitude IS NOT NULL AND longitude IS NOT NULL`
    );
    const [volunteers] = await pool.query(
      `SELECT u.user_id AS id, u.name, u.role,
              ROUND(u.latitude, 2) AS lat, ROUND(u.longitude, 2) AS lng
       FROM users u
       INNER JOIN user_settings us ON us.user_id = u.user_id AND us.show_on_map = 1
       WHERE u.latitude IS NOT NULL AND u.longitude IS NOT NULL AND u.role IN ('Volunteer','Worker')`
    );

    res.json({ requests, resources, volunteers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ------------- NEARBY USERS -------------
app.post('/api/reports', requireAuth, async (req, res) => {
  const reporterId = req.authPayload.id;
  const { targetType, targetId, reason, details } = req.body || {};
  const validReasons = ['unsafe', 'harassment', 'scam', 'privacy', 'other'];
  if (!['request', 'user'].includes(targetType) || !targetId || !validReasons.includes(reason)) {
    return res.status(400).json({ error: 'Choose a valid item and report reason.' });
  }
  if (targetType === 'user' && targetId === reporterId) {
    return res.status(400).json({ error: 'You cannot report your own account.' });
  }
  if (details && String(details).length > 1000) {
    return res.status(400).json({ error: 'Report details must be 1,000 characters or fewer.' });
  }

  try {
    const table = targetType === 'request' ? 'emergency_request' : 'users';
    const key = targetType === 'request' ? 'req_id' : 'user_id';
    const [[target]] = await pool.query(`SELECT ${key} AS id FROM ${table} WHERE ${key} = ?`, [targetId]);
    if (!target) return res.status(404).json({ error: 'The item you selected is no longer available.' });

    const reportId = `report-${crypto.randomUUID()}`;
    await pool.query(
      `INSERT INTO moderation_reports
         (report_id, reporter_id, target_type, target_id, reason, details, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending', NOW())`,
      [reportId, reporterId, targetType, targetId, reason, details ? String(details).trim() : null]
    );
    res.status(201).json({ success: true, reportId, message: 'Your report was sent to the moderation team.' });
  } catch (err) {
    console.error('Create moderation report error:', err.message);
    res.status(500).json({ error: 'Could not send your report. Please try again.' });
  }
});

app.get('/api/users/blocked', requireAuth, async (req, res) => {
  try {
    const [users] = await pool.query(
      `SELECT b.blocked_user_id AS id, u.name, b.created_at
       FROM blocked_users b
       INNER JOIN users u ON u.user_id = b.blocked_user_id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`,
      [req.authPayload.id]
    );
    res.json({ users });
  } catch (err) {
    console.error('Get blocked users error:', err.message);
    res.status(500).json({ error: 'Could not load your blocked people.' });
  }
});

app.post('/api/users/:id/block', requireAuth, async (req, res) => {
  const userId = req.authPayload.id;
  const blockedUserId = req.params.id;
  if (userId === blockedUserId) return res.status(400).json({ error: 'You cannot block your own account.' });

  try {
    const [[target]] = await pool.query('SELECT user_id FROM users WHERE user_id = ?', [blockedUserId]);
    if (!target) return res.status(404).json({ error: 'That account could not be found.' });
    await pool.query(
      'INSERT IGNORE INTO blocked_users (user_id, blocked_user_id, created_at) VALUES (?, ?, NOW())',
      [userId, blockedUserId]
    );
    res.json({ success: true, message: 'This person is blocked. They will no longer appear in nearby people or be able to message you.' });
  } catch (err) {
    console.error('Block user error:', err.message);
    res.status(500).json({ error: 'Could not block this person.' });
  }
});

app.delete('/api/users/:id/block', requireAuth, async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM blocked_users WHERE user_id = ? AND blocked_user_id = ?',
      [req.authPayload.id, req.params.id]
    );
    res.json({ success: true, message: 'This person has been unblocked.' });
  } catch (err) {
    console.error('Unblock user error:', err.message);
    res.status(500).json({ error: 'Could not unblock this person.' });
  }
});

app.get('/api/admin/reports', requireAuth, requireAdmin, async (req, res) => {
  if (req.authPayload.role !== 'Admin') return res.status(403).json({ error: 'Forbidden' });
  try {
    const [reports] = await pool.query(
      `SELECT r.report_id, r.target_type, r.target_id, r.reason, r.details, r.status, r.created_at,
              reporter.name AS reporter_name,
              CASE
                WHEN r.target_type = 'user' THEN (SELECT target.name FROM users target WHERE target.user_id = r.target_id)
                WHEN r.target_type = 'request' THEN (SELECT CONCAT(er.category, ': ', LEFT(er.description, 180)) FROM emergency_request er WHERE er.req_id = r.target_id)
                ELSE NULL
              END AS target_summary
       FROM moderation_reports r
       INNER JOIN users reporter ON reporter.user_id = r.reporter_id
       WHERE r.status = 'Pending'
       ORDER BY r.created_at ASC
       LIMIT 100`
    );
    res.json({ reports });
  } catch (err) {
    console.error('Get moderation reports error:', err.message);
    res.status(500).json({ error: 'Could not load moderation reports.' });
  }
});

app.put('/api/admin/reports/:reportId', requireAuth, requireAdmin, async (req, res) => {
  if (req.authPayload.role !== 'Admin') return res.status(403).json({ error: 'Forbidden' });
  const { action } = req.body || {};
  if (!['reviewed', 'actioned'].includes(action)) {
    return res.status(400).json({ error: 'Choose reviewed or actioned.' });
  }
  try {
    const [result] = await pool.query(
      `UPDATE moderation_reports
       SET status = ?, reviewer_id = ?, reviewed_at = NOW()
       WHERE report_id = ? AND status = 'Pending'`,
      [action === 'actioned' ? 'Actioned' : 'Reviewed', req.authPayload.id, req.params.reportId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Pending report not found.' });
    res.json({ success: true, message: 'Report review saved.' });
  } catch (err) {
    console.error('Review moderation report error:', err.message);
    res.status(500).json({ error: 'Could not update this report.' });
  }
});

app.get('/api/admin/jobs', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [jobs] = await pool.query(
      `SELECT j.job_id AS id, j.job_id, j.poster_id, poster.name AS poster_name,
              j.worker_id, worker.name AS worker_name, j.title, j.description, j.category,
              j.value_amount, j.location_text, j.duration_estimate, j.status, j.image_url,
              j.show_in_previous_works, j.previous_work_summary,
              j.posted_at, j.assigned_at, j.completed_at
       FROM community_job j
       INNER JOIN users poster ON poster.user_id = j.poster_id
       LEFT JOIN users worker ON worker.user_id = j.worker_id
       ORDER BY j.posted_at DESC LIMIT 500`
    );
    res.json({ jobs });
  } catch (err) {
    console.error('Get admin jobs error:', err.message);
    res.status(500).json({ error: 'Could not load community tasks.' });
  }
});

app.post('/api/admin/jobs', requireAuth, requireAdmin, async (req, res) => {
  const { poster_id, worker_id, title, description, category, value_amount, location_text,
    duration_estimate, status, image_url, show_in_previous_works, previous_work_summary } = req.body || {};
  const jobStatus = status || 'Open';
  const sharePreviousWork = isEnabled(show_in_previous_works);
  const publicSummary = String(previous_work_summary || '').trim();
  if (!poster_id || !String(title || '').trim() || !String(description || '').trim() ||
      !String(category || '').trim()) {
    return res.status(400).json({ error: 'Choose a poster and provide a title, description, and category.' });
  }
  if (String(title).length > 255 || String(category).length > 100 ||
      String(description).length > 5000 || String(location_text || '').length > 255 ||
      String(duration_estimate || '').length > 100 ||
      !['Open', 'Assigned', 'Awaiting Confirmation', 'Completed', 'Cancelled'].includes(jobStatus) ||
      (sharePreviousWork && (publicSummary.length < 20 || publicSummary.length > 500))) {
    return res.status(400).json({ error: 'Check the task details and choose a valid status.' });
  }
  if (['Assigned', 'Awaiting Confirmation', 'Completed'].includes(jobStatus) && !worker_id) {
    return res.status(400).json({ error: 'Assign a worker before using this task status.' });
  }
  try {
    const [[poster]] = await pool.query('SELECT user_id FROM users WHERE user_id = ?', [poster_id]);
    if (!poster) return res.status(400).json({ error: 'The selected task poster does not exist.' });
    if (worker_id && worker_id === poster_id) {
      return res.status(400).json({ error: 'The task poster cannot also be its assigned worker.' });
    }
    if (worker_id) {
      const [[worker]] = await pool.query(
        "SELECT user_id FROM users WHERE user_id = ? AND role IN ('Volunteer', 'Worker')",
        [worker_id]
      );
      if (!worker) return res.status(400).json({ error: 'Choose an existing volunteer or worker.' });
    }

    const jobId = `job-${crypto.randomUUID()}`;
    await pool.query(
      `INSERT INTO community_job
       (job_id, poster_id, title, description, category, value_amount, location_text,
        duration_estimate, status, worker_id, image_url, show_in_previous_works,
        previous_work_summary, posted_at, assigned_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(),
               IF(? IN ('Assigned', 'Awaiting Confirmation', 'Completed'), NOW(), NULL),
               IF(? = 'Completed', NOW(), NULL))`,
      [jobId, poster_id, String(title).trim(), String(description).trim(), String(category).trim(),
        value_amount || null, location_text || null, duration_estimate || null, jobStatus,
        worker_id || null, image_url || null, sharePreviousWork ? 1 : 0,
        sharePreviousWork ? publicSummary : null,
        jobStatus, jobStatus]
    );
    await pool.query(
      `INSERT INTO community_job_updates (update_id, job_id, actor_id, status, note, created_at)
       VALUES (?, ?, ?, ?, 'Task added by an administrator.', NOW())`,
      [`update-${crypto.randomUUID()}`, jobId, req.authPayload.id, jobStatus]
    );
    if (worker_id && ['Assigned', 'Awaiting Confirmation', 'Completed'].includes(jobStatus)) {
      await ensureAssignmentConversation(pool, `Job ${jobId}`, poster_id, worker_id);
    }
    if (worker_id && ['Assigned', 'Awaiting Confirmation'].includes(jobStatus)) {
      await createNotification(
        worker_id,
        'A community task was assigned to you',
        'Open Community Tasks to review the task and coordinate with the poster.'
      );
    }
    res.status(201).json({ success: true, jobId, message: 'Community task added.' });
  } catch (err) {
    console.error('Create admin job error:', err.message);
    res.status(500).json({ error: 'Could not add this community task.' });
  }
});

app.put('/api/admin/jobs/:jobId', requireAuth, requireAdmin, async (req, res) => {
  const { poster_id, worker_id, title, description, category, value_amount, location_text,
    duration_estimate, status, image_url, show_in_previous_works, previous_work_summary } = req.body || {};
  const sharePreviousWork = isEnabled(show_in_previous_works);
  const publicSummary = String(previous_work_summary || '').trim();
  if (!poster_id || !String(title || '').trim() || !String(description || '').trim() ||
      !String(category || '').trim() || String(title).length > 255 ||
      String(category).length > 100 || String(description).length > 5000 ||
      String(location_text || '').length > 255 || String(duration_estimate || '').length > 100 ||
      !['Open', 'Assigned', 'Awaiting Confirmation', 'Completed', 'Cancelled'].includes(status) ||
      (sharePreviousWork && (publicSummary.length < 20 || publicSummary.length > 500))) {
    return res.status(400).json({ error: 'Check the task details and choose a valid status.' });
  }
  if (['Assigned', 'Awaiting Confirmation', 'Completed'].includes(status) && !worker_id) {
    return res.status(400).json({ error: 'Assign a worker before using this task status.' });
  }
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [[job]] = await connection.query(
      'SELECT status, poster_id, worker_id, title FROM community_job WHERE job_id = ? FOR UPDATE',
      [req.params.jobId]
    );
    if (!job) {
      await connection.rollback();
      return res.status(404).json({ error: 'Community task not found.' });
    }
    const [[poster]] = await connection.query('SELECT user_id FROM users WHERE user_id = ?', [poster_id]);
    if (!poster) {
      await connection.rollback();
      return res.status(400).json({ error: 'The selected task poster does not exist.' });
    }
    if (worker_id && worker_id === poster_id) {
      await connection.rollback();
      return res.status(400).json({ error: 'The task poster cannot also be its assigned worker.' });
    }
    if (worker_id) {
      const [[worker]] = await connection.query(
        "SELECT user_id FROM users WHERE user_id = ? AND role IN ('Volunteer', 'Worker')",
        [worker_id]
      );
      if (!worker) {
        await connection.rollback();
        return res.status(400).json({ error: 'Choose an existing volunteer or worker.' });
      }
    }
    await connection.query(
      `UPDATE community_job
       SET poster_id = ?, worker_id = ?, title = ?, description = ?, category = ?,
           value_amount = ?, location_text = ?, duration_estimate = ?, status = ?, image_url = ?,
           show_in_previous_works = ?, previous_work_summary = ?,
           assigned_at = CASE WHEN ? IN ('Assigned', 'Awaiting Confirmation', 'Completed')
                              THEN COALESCE(assigned_at, NOW()) WHEN ? = 'Open' THEN NULL ELSE assigned_at END,
           completed_at = CASE WHEN ? = 'Completed' THEN COALESCE(completed_at, NOW())
                               WHEN ? <> 'Completed' THEN NULL ELSE completed_at END
       WHERE job_id = ?`,
      [poster_id, worker_id || null, String(title).trim(), String(description).trim(),
        String(category).trim(), value_amount || null, location_text || null,
        duration_estimate || null, status, image_url || null,
        sharePreviousWork ? 1 : 0, sharePreviousWork ? publicSummary : null,
        status, status, status, status,
        req.params.jobId]
    );
    if (job.status !== status) {
      await connection.query(
        `INSERT INTO community_job_updates (update_id, job_id, actor_id, status, note, created_at)
         VALUES (?, ?, ?, ?, 'Task updated by an administrator.', NOW())`,
        [`update-${crypto.randomUUID()}`, req.params.jobId, req.authPayload.id, status]
      );
    }
    const workerChanged = job.worker_id !== (worker_id || null);
    if (worker_id && ['Assigned', 'Awaiting Confirmation', 'Completed'].includes(status)) {
      await ensureAssignmentConversation(connection, `Job ${req.params.jobId}`, poster_id, worker_id);
    }
    await connection.commit();
    if (workerChanged && worker_id && ['Assigned', 'Awaiting Confirmation'].includes(status)) {
      await createNotification(
        worker_id,
        'A community task was assigned to you',
        `Open Community Tasks to review "${String(title).trim()}" and coordinate with the poster.`
      );
    }
    res.json({ success: true, message: 'Community task updated.' });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Update admin job error:', err.message);
    res.status(500).json({ error: 'Could not update this community task.' });
  } finally {
    if (connection) connection.release();
  }
});

app.delete('/api/admin/jobs/:jobId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM community_job WHERE job_id = ?', [req.params.jobId]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Community task not found.' });
    res.json({ success: true, message: 'Community task deleted.' });
  } catch (err) {
    console.error('Delete admin job error:', err.message);
    res.status(500).json({ error: 'Could not delete this community task.' });
  }
});

app.get('/api/admin/requests', requireAuth, requireAdmin, async (req, res) => {
  try {
    const activeOnly = req.query.scope === 'active';
    const [requests] = await pool.query(
      `SELECT r.req_id AS id, r.req_id, r.user_id, owner.name AS requester_name,
              owner.email AS requester_email, r.volunteer_id, helper.name AS volunteer_name,
              r.category, r.description, r.location_text, r.urgency_level, r.status,
              r.contact_number, r.share_contact, r.image_url, r.show_in_previous_works,
              r.previous_work_summary, r.created_at, r.assigned_at, r.resolved_at
       FROM emergency_request r
       INNER JOIN users owner ON owner.user_id = r.user_id
       LEFT JOIN users helper ON helper.user_id = r.volunteer_id
       ${activeOnly ? "WHERE r.status IN ('Pending', 'Assigned', 'Awaiting Confirmation')" : ''}
       ORDER BY CASE r.urgency_level
                  WHEN 'Critical' THEN 0 WHEN 'High' THEN 1
                  WHEN 'Medium' THEN 2 ELSE 3
                END, r.created_at DESC
       LIMIT 500`
    );
    res.json({ requests });
  } catch (err) {
    console.error('Get admin request list error:', err.message);
    res.status(500).json({ error: 'Could not load help requests.' });
  }
});

app.post('/api/admin/requests', requireAuth, requireAdmin, async (req, res) => {
  const { user_id, volunteer_id, category, description, location_text, urgency_level, status,
    contact_number, share_contact, image_url, show_in_previous_works, previous_work_summary } = req.body || {};
  const requestStatus = status || 'Pending';
  const sharePreviousWork = isEnabled(show_in_previous_works);
  const publicSummary = String(previous_work_summary || '').trim();
  if (!user_id || !String(category || '').trim() || !String(description || '').trim() ||
      !['Critical', 'High', 'Medium', 'Low'].includes(urgency_level) ||
      !['Pending', 'Assigned', 'Awaiting Confirmation', 'Resolved', 'Cancelled'].includes(requestStatus) ||
      String(category).length > 100 || String(description).length > 5000 ||
      String(location_text || '').length > 255 || String(contact_number || '').length > 32 ||
      (sharePreviousWork && (publicSummary.length < 20 || publicSummary.length > 500))) {
    return res.status(400).json({ error: 'Check the request details, urgency, and status.' });
  }
  if (['Assigned', 'Awaiting Confirmation', 'Resolved'].includes(requestStatus) && !volunteer_id) {
    return res.status(400).json({ error: 'Assign a volunteer before using this request status.' });
  }
  try {
    const [[owner]] = await pool.query('SELECT user_id FROM users WHERE user_id = ?', [user_id]);
    if (!owner) return res.status(400).json({ error: 'Choose an existing requester.' });
    if (volunteer_id && volunteer_id === user_id) {
      return res.status(400).json({ error: 'The requester cannot also be the assigned volunteer.' });
    }
    if (volunteer_id) {
      const [[volunteer]] = await pool.query(
        "SELECT user_id FROM users WHERE user_id = ? AND role IN ('Volunteer', 'Worker')",
        [volunteer_id]
      );
      if (!volunteer) return res.status(400).json({ error: 'Choose an existing volunteer or worker.' });
    }
    const requestId = `req-${crypto.randomUUID()}`;
    await pool.query(
      `INSERT INTO emergency_request
       (req_id, user_id, category, description, location_text, urgency_level, status,
        volunteer_id, contact_number, share_contact, image_url, show_in_previous_works,
        previous_work_summary, created_at, assigned_at, resolved_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(),
               IF(? IN ('Assigned', 'Awaiting Confirmation'), NOW(), NULL),
               IF(? = 'Resolved', NOW(), NULL))`,
      [requestId, user_id, String(category).trim(), String(description).trim(),
        location_text || null, urgency_level, requestStatus, volunteer_id || null,
        contact_number || null, isEnabled(share_contact) ? 1 : 0, image_url || null,
        sharePreviousWork ? 1 : 0, sharePreviousWork ? publicSummary : null,
        requestStatus, requestStatus]
    );
    await pool.query(
      `INSERT INTO request_updates (update_id, req_id, actor_id, status, note, created_at)
       VALUES (?, ?, ?, ?, 'Request added by an administrator.', NOW())`,
      [`update-${crypto.randomUUID()}`, requestId, req.authPayload.id, requestStatus]
    );
    if (volunteer_id && ['Assigned', 'Awaiting Confirmation', 'Resolved'].includes(requestStatus)) {
      await ensureAssignmentConversation(pool, `Request ${requestId}`, user_id, volunteer_id);
    }
    if (volunteer_id && ['Assigned', 'Awaiting Confirmation'].includes(requestStatus)) {
      await createNotification(
        volunteer_id,
        'An emergency request was assigned to you',
        'Open your request updates to coordinate safely with the requester.'
      );
    }
    res.status(201).json({ success: true, requestId, message: 'Help request added.' });
  } catch (err) {
    console.error('Create admin request error:', err.message);
    res.status(500).json({ error: 'Could not add this help request.' });
  }
});

app.put('/api/admin/requests/:requestId', requireAuth, requireAdmin, async (req, res) => {
  const { user_id, volunteer_id, category, description, location_text, urgency_level, status,
    contact_number, share_contact, image_url, show_in_previous_works, previous_work_summary } = req.body || {};
  const sharePreviousWork = isEnabled(show_in_previous_works);
  const publicSummary = String(previous_work_summary || '').trim();
  if (!user_id || !String(category || '').trim() || !String(description || '').trim() ||
      !['Critical', 'High', 'Medium', 'Low'].includes(urgency_level) ||
      !['Pending', 'Assigned', 'Awaiting Confirmation', 'Resolved', 'Cancelled'].includes(status) ||
      String(category).length > 100 || String(description).length > 5000 ||
      String(location_text || '').length > 255 || String(contact_number || '').length > 32 ||
      (sharePreviousWork && (publicSummary.length < 20 || publicSummary.length > 500))) {
    return res.status(400).json({ error: 'Check the request details, urgency, and status.' });
  }
  if (['Assigned', 'Awaiting Confirmation', 'Resolved'].includes(status) && !volunteer_id) {
    return res.status(400).json({ error: 'Assign a volunteer before using this request status.' });
  }
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [[request]] = await connection.query(
      'SELECT status, user_id, volunteer_id, category FROM emergency_request WHERE req_id = ? FOR UPDATE',
      [req.params.requestId]
    );
    if (!request) {
      await connection.rollback();
      return res.status(404).json({ error: 'Help request not found.' });
    }
    const [[owner]] = await connection.query('SELECT user_id FROM users WHERE user_id = ?', [user_id]);
    if (!owner) {
      await connection.rollback();
      return res.status(400).json({ error: 'Choose an existing requester.' });
    }
    if (volunteer_id && volunteer_id === user_id) {
      await connection.rollback();
      return res.status(400).json({ error: 'The requester cannot also be the assigned volunteer.' });
    }
    if (volunteer_id) {
      const [[volunteer]] = await connection.query(
        "SELECT user_id FROM users WHERE user_id = ? AND role IN ('Volunteer', 'Worker')",
        [volunteer_id]
      );
      if (!volunteer) {
        await connection.rollback();
        return res.status(400).json({ error: 'Choose an existing volunteer or worker.' });
      }
    }
    await connection.query(
      `UPDATE emergency_request
       SET user_id = ?, volunteer_id = ?, category = ?, description = ?, location_text = ?,
           urgency_level = ?, status = ?, contact_number = ?, share_contact = ?, image_url = ?,
           show_in_previous_works = ?, previous_work_summary = ?,
           assigned_at = CASE WHEN ? IN ('Assigned', 'Awaiting Confirmation')
                              THEN COALESCE(assigned_at, NOW()) WHEN ? = 'Pending' THEN NULL ELSE assigned_at END,
           resolved_at = CASE WHEN ? = 'Resolved' THEN COALESCE(resolved_at, NOW())
                              WHEN ? <> 'Resolved' THEN NULL ELSE resolved_at END
       WHERE req_id = ?`,
      [user_id, volunteer_id || null, String(category).trim(), String(description).trim(),
        location_text || null, urgency_level, status, contact_number || null,
        isEnabled(share_contact) ? 1 : 0, image_url || null,
        sharePreviousWork ? 1 : 0, sharePreviousWork ? publicSummary : null,
        status, status, status, status,
        req.params.requestId]
    );
    if (request.status !== status) {
      await connection.query(
        `INSERT INTO request_updates (update_id, req_id, actor_id, status, note, created_at)
         VALUES (?, ?, ?, ?, 'Request updated by an administrator.', NOW())`,
        [`update-${crypto.randomUUID()}`, req.params.requestId, req.authPayload.id, status]
      );
    }
    const volunteerChanged = request.volunteer_id !== (volunteer_id || null);
    if (volunteer_id && ['Assigned', 'Awaiting Confirmation', 'Resolved'].includes(status)) {
      await ensureAssignmentConversation(
        connection,
        `Request ${req.params.requestId}`,
        user_id,
        volunteer_id
      );
    }
    await connection.commit();
    if (volunteerChanged && volunteer_id && ['Assigned', 'Awaiting Confirmation'].includes(status)) {
      await createNotification(
        volunteer_id,
        'An emergency request was assigned to you',
        `Open your request updates to coordinate safely about "${String(category).trim()}".`
      );
    }
    res.json({ success: true, message: 'Help request updated.' });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Update admin request error:', err.message);
    res.status(500).json({ error: 'Could not update this help request.' });
  } finally {
    if (connection) connection.release();
  }
});

app.delete('/api/admin/requests/:requestId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM emergency_request WHERE req_id = ?',
      [req.params.requestId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Help request not found.' });
    res.json({ success: true, message: 'Help request deleted.' });
  } catch (err) {
    console.error('Delete admin request error:', err.message);
    res.status(500).json({ error: 'Could not delete this help request.' });
  }
});

app.get('/api/admin/account-applications', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [applications] = await pool.query(
      `SELECT user_id, name, email, created_at
       FROM users
       WHERE approval_status = 'Pending' AND role <> 'Admin'
       ORDER BY created_at ASC
       LIMIT 50`
    );
    const [[pilot]] = await pool.query(
      `SELECT p.max_members,
              (SELECT COUNT(*) FROM users
               WHERE approval_status = 'Approved' AND role <> 'Admin') AS approved_members,
              (SELECT COUNT(*) FROM users
               WHERE approval_status = 'Pending' AND role <> 'Admin') AS pending_applications
       FROM pilot_settings p
       WHERE p.setting_id = 1`
    );
    res.json({ applications, pilot });
  } catch (err) {
    console.error('Get account applications error:', err.message);
    res.status(500).json({ error: 'Could not load pilot access applications.' });
  }
});

app.put('/api/admin/account-applications/:userId/review', requireAuth, requireAdmin, async (req, res) => {
  const { action } = req.body || {};
  if (!['approve', 'reject'].includes(action)) {
    return res.status(400).json({ error: 'Choose approve or reject.' });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [[pilot]] = await connection.query(
      'SELECT max_members FROM pilot_settings WHERE setting_id = 1 FOR UPDATE'
    );
    if (!pilot) {
      await connection.rollback();
      return res.status(503).json({ error: 'Pilot registration is not configured.' });
    }

    const [[applicant]] = await connection.query(
      `SELECT user_id, name, approval_status, role
       FROM users
       WHERE user_id = ?
       FOR UPDATE`,
      [req.params.userId]
    );
    if (!applicant || applicant.role === 'Admin' || applicant.approval_status !== 'Pending') {
      await connection.rollback();
      return res.status(404).json({ error: 'Pending account application not found.' });
    }

    if (action === 'approve') {
      const [[{ approvedCount }]] = await connection.query(
        `SELECT COUNT(*) AS approvedCount
         FROM users
         WHERE approval_status = 'Approved' AND role <> 'Admin'`
      );
      if (approvedCount >= pilot.max_members) {
        await connection.rollback();
        return res.status(409).json({ error: 'The pilot already has its maximum number of approved members.' });
      }
    }

    const approvalStatus = action === 'approve' ? 'Approved' : 'Rejected';
    await connection.query(
      'UPDATE users SET approval_status = ? WHERE user_id = ?',
      [approvalStatus, applicant.user_id]
    );
    await connection.commit();
    await createNotification(
      applicant.user_id,
      action === 'approve' ? 'Pilot account approved' : 'Pilot application reviewed',
      action === 'approve'
        ? 'Your account is approved. You can now sign in and participate in the pilot.'
        : 'Your pilot application was not approved. Please contact the team if you have questions.'
    );
    res.json({ success: true, approval_status: approvalStatus, message: `Account application ${action}d.` });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Review account application error:', err.message);
    res.status(500).json({ error: 'Could not update this account application.' });
  } finally {
    if (connection) connection.release();
  }
});

app.get('/api/users/nearby', requireAuth, async (req, res) => {
  try {
    const uid = req.authPayload.id;
    const parsedRadius = Number.parseFloat(req.query.radiusKm || '10');
    const radiusKm = Number.isFinite(parsedRadius) && parsedRadius > 0
      ? Math.min(parsedRadius, 100)
      : 10;

    // get current user's location
    const [[me]] = await pool.query(
      'SELECT latitude, longitude FROM users WHERE user_id = ?',
      [uid]
    );

    if (!me || me.latitude == null || me.longitude == null) {
      return res.json({
        success: false,
        reason: 'no_location',
        message: 'Current user has no saved location.'
      });
    }

    const lat = me.latitude;
    const lng = me.longitude;

    // Haversine formula in MySQL to calculate distance
    const [rows] = await pool.query(
      `
      SELECT 
        u.user_id AS id,
        u.name,
        u.role,
        ROUND(
          6371 * ACOS(LEAST(1, GREATEST(-1,
            COS(RADIANS(?)) * COS(RADIANS(u.latitude)) *
            COS(RADIANS(u.longitude) - RADIANS(?)) +
            SIN(RADIANS(?)) * SIN(RADIANS(u.latitude))
          ))),
          1
        ) AS distance_km
      FROM users u
      INNER JOIN user_settings us ON us.user_id = u.user_id AND us.show_on_map = 1
      WHERE u.user_id <> ?
        AND u.latitude IS NOT NULL
        AND u.longitude IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM blocked_users b
          WHERE (b.user_id = ? AND b.blocked_user_id = u.user_id)
             OR (b.user_id = u.user_id AND b.blocked_user_id = ?)
        )
      HAVING distance_km <= ?
      ORDER BY distance_km ASC
      LIMIT 50
      `,
      [lat, lng, lat, uid, uid, uid, radiusKm]
    );

    res.json({ success: true, users: rows, radiusKm });
  } catch (err) {
    console.error('Nearby users error', err);
    res.status(500).json({ error: err.message });
  }
});


// ------------- ADMIN DASHBOARD -------------
app.get('/api/admin/dashboard', requireAuth, requireAdmin, async (req, res) => {
  try {
    if (req.authPayload.role !== 'Admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const [[{ usersCount }]] = await pool.query(
      `SELECT COUNT(*) AS usersCount
       FROM users
       WHERE approval_status = 'Approved' AND role <> 'Admin'`
    );
    const [[pilot]] = await pool.query(
      `SELECT p.max_members,
              (SELECT COUNT(*) FROM users
               WHERE approval_status = 'Pending' AND role <> 'Admin') AS pendingAccountApplications
       FROM pilot_settings p
       WHERE p.setting_id = 1`
    );
    const [[{ pendingRequests }]] = await pool.query(
      `SELECT COUNT(*) AS pendingRequests FROM emergency_request WHERE status = 'Pending'`
    );
    const [[{ openJobs }]] = await pool.query(
      `SELECT COUNT(*) AS openJobs FROM community_job WHERE status = 'Open'`
    );
    const [[{ pendingApplications }]] = await pool.query(
      `SELECT COUNT(*) AS pendingApplications FROM volunteer_application WHERE status = 'Pending'`
    );

    const [recentActivity] = await pool.query(
      `SELECT 'request' AS action, req_id AS id, created_at 
       FROM emergency_request 
       ORDER BY created_at DESC LIMIT 5`
    );

    res.json({
      totalUsers: usersCount,
      maxPilotMembers: pilot ? pilot.max_members : 50,
      pendingAccountApplications: pilot ? pilot.pendingAccountApplications : 0,
      pendingRequests,
      openJobs,
      pendingApplications,
      recentActivity
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Admin: list users (paginated)
app.get('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsedPage = Number.parseInt(req.query.page || '1', 10);
    const parsedLimit = Number.parseInt(req.query.limit || '500', 10);
    const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
    const limit = Number.isFinite(parsedLimit) ? Math.min(500, Math.max(1, parsedLimit)) : 500;
    const offset = (page - 1) * limit;

    const [rows] = await pool.query(
      `SELECT user_id, name, email, role, phone, skills, availability,
              approval_status, is_verified, joined_date
       FROM users
       ORDER BY joined_date DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );

    const [[{ total }]] = await pool.query(
      'SELECT COUNT(*) AS total FROM users'
    );

    res.json({ users: rows, page, limit, total });
  } catch (err) {
    console.error('Admin users error', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  const { name, email, password, role, phone, skills, availability, approval_status, is_verified } = req.body || {};
  const allowedRoles = ['User', 'Volunteer', 'Worker', 'NGO', 'Donor', 'Government', 'Admin'];
  const allowedApprovalStatuses = ['Pending', 'Approved', 'Rejected', 'Suspended'];
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!String(name || '').trim() || String(name).trim().length > 120 ||
      normalizedEmail.length > 191 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      typeof password !== 'string' || password.length < 12 || password.length > 128 ||
      !allowedRoles.includes(role) ||
      !allowedApprovalStatuses.includes(approval_status || 'Approved')) {
    return res.status(400).json({
      error: 'Provide a name, valid email, password of at least 12 characters, role, and account status.'
    });
  }
  if (String(phone || '').length > 32 || String(skills || '').length > 5000 ||
      String(availability || '').length > 100) {
    return res.status(400).json({ error: 'Phone or availability is too long.' });
  }
  let connection;
  try {
    const userId = `user-${crypto.randomUUID()}`;
    const passwordHash = await bcrypt.hash(password, 12);
    const accountStatus = approval_status || 'Approved';
    connection = await pool.getConnection();
    await connection.beginTransaction();
    if (role !== 'Admin' && accountStatus === 'Approved') {
      const [[pilot]] = await connection.query(
        'SELECT max_members FROM pilot_settings WHERE setting_id = 1 FOR UPDATE'
      );
      if (!pilot) {
        await connection.rollback();
        return res.status(503).json({ error: 'Pilot registration is not configured.' });
      }
      const [[{ approvedCount }]] = await connection.query(
        `SELECT COUNT(*) AS approvedCount FROM users
         WHERE approval_status = 'Approved' AND role <> 'Admin'`
      );
      if (approvedCount >= pilot.max_members) {
        await connection.rollback();
        return res.status(409).json({ error: 'The pilot has reached its approved-member limit. Add this account as Pending instead.' });
      }
    }
    await connection.query(
      `INSERT INTO users
       (user_id, name, email, password_hash, role, phone, skills, availability,
        approval_status, is_verified, joined_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [userId, String(name).trim(), normalizedEmail, passwordHash, role, phone || null,
        skills || null, availability || null, accountStatus, isEnabled(is_verified) ? 1 : 0]
    );
    await connection.commit();
    res.status(201).json({ success: true, userId, message: 'Member added.' });
  } catch (err) {
    if (connection) await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An account already uses this email address.' });
    }
    console.error('Create admin user error:', err.message);
    res.status(500).json({ error: 'Could not add this member.' });
  } finally {
    if (connection) connection.release();
  }
});

app.put('/api/admin/users/:userId', requireAuth, requireAdmin, async (req, res) => {
  const { name, email, password, role, phone, skills, availability, approval_status, is_verified } = req.body || {};
  const allowedRoles = ['User', 'Volunteer', 'Worker', 'NGO', 'Donor', 'Government', 'Admin'];
  const allowedApprovalStatuses = ['Pending', 'Approved', 'Rejected', 'Suspended'];
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!String(name || '').trim() || String(name).trim().length > 120 ||
      normalizedEmail.length > 191 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      (password != null && password !== '' &&
        (typeof password !== 'string' || password.length < 12 || password.length > 128)) ||
      !allowedRoles.includes(role) ||
      !allowedApprovalStatuses.includes(approval_status) ||
      String(phone || '').length > 32 || String(skills || '').length > 5000 ||
      String(availability || '').length > 100) {
    return res.status(400).json({ error: 'Check the member details, role, status, and password length.' });
  }
  if (req.params.userId === req.authPayload.id &&
      (role !== 'Admin' || approval_status !== 'Approved')) {
    return res.status(400).json({ error: 'You cannot remove your own administrator access.' });
  }
  let connection;
  try {
    const params = [
      String(name).trim(), normalizedEmail, role, phone || null, skills || null,
      availability || null, approval_status, isEnabled(is_verified) ? 1 : 0
    ];
    let passwordClause = '';
    if (password) {
      passwordClause = ', password_hash = ?';
      params.push(await bcrypt.hash(password, 12));
    }
    params.push(req.params.userId);
    connection = await pool.getConnection();
    await connection.beginTransaction();
    let pilot = null;
    if (role !== 'Admin' && approval_status === 'Approved') {
      [[pilot]] = await connection.query(
        'SELECT max_members FROM pilot_settings WHERE setting_id = 1 FOR UPDATE'
      );
      if (!pilot) {
        await connection.rollback();
        return res.status(503).json({ error: 'Pilot registration is not configured.' });
      }
    }
    const [activeAdmins] = await connection.query(
      "SELECT user_id FROM users WHERE role = 'Admin' AND approval_status = 'Approved' FOR UPDATE"
    );
    const [[existing]] = await connection.query(
      'SELECT user_id, role, approval_status FROM users WHERE user_id = ? FOR UPDATE',
      [req.params.userId]
    );
    if (!existing) {
      await connection.rollback();
      return res.status(404).json({ error: 'Member not found.' });
    }
    const activatingMember = role !== 'Admin' && approval_status === 'Approved' &&
      !(existing.role !== 'Admin' && existing.approval_status === 'Approved');
    if (activatingMember) {
      const [[{ approvedCount }]] = await connection.query(
        `SELECT COUNT(*) AS approvedCount FROM users
         WHERE approval_status = 'Approved' AND role <> 'Admin' AND user_id <> ?`,
        [existing.user_id]
      );
      if (approvedCount >= pilot.max_members) {
        await connection.rollback();
        return res.status(409).json({ error: 'The pilot has reached its approved-member limit.' });
      }
    }
    if (existing.role === 'Admin' && existing.approval_status === 'Approved' &&
        (role !== 'Admin' || approval_status !== 'Approved')) {
      if (activeAdmins.length <= 1) {
        await connection.rollback();
        return res.status(409).json({ error: 'The last active administrator cannot be demoted or suspended.' });
      }
    }
    await connection.query(
      `UPDATE users
       SET name = ?, email = ?, role = ?, phone = ?, skills = ?, availability = ?,
           approval_status = ?, is_verified = ?${passwordClause}
       WHERE user_id = ?`,
      params
    );
    await connection.commit();
    res.json({ success: true, message: 'Member updated.' });
  } catch (err) {
    if (connection) await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An account already uses this email address.' });
    }
    console.error('Update admin user error:', err.message);
    res.status(500).json({ error: 'Could not update this member.' });
  } finally {
    if (connection) connection.release();
  }
});

app.delete('/api/admin/users/:userId', requireAuth, requireAdmin, async (req, res) => {
  if (req.params.userId === req.authPayload.id) {
    return res.status(400).json({ error: 'You cannot delete your own administrator account.' });
  }
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [admins] = await connection.query(
      "SELECT user_id, approval_status FROM users WHERE role = 'Admin' FOR UPDATE"
    );
    const [[target]] = await connection.query(
      'SELECT user_id, role, approval_status FROM users WHERE user_id = ? FOR UPDATE',
      [req.params.userId]
    );
    if (!target) {
      await connection.rollback();
      return res.status(404).json({ error: 'Member not found.' });
    }
    const activeAdmins = admins.filter((admin) => admin.approval_status === 'Approved');
    if (target.role === 'Admin' && target.approval_status === 'Approved' && activeAdmins.length <= 1) {
      await connection.rollback();
      return res.status(409).json({ error: 'The last active administrator account cannot be deleted.' });
    }
    await connection.query('DELETE FROM users WHERE user_id = ?', [req.params.userId]);
    await connection.commit();
    res.json({ success: true, message: 'Member and associated account data deleted.' });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Delete admin user error:', err.message);
    res.status(500).json({ error: 'Could not delete this member.' });
  } finally {
    if (connection) connection.release();
  }
});

// --- Admin: list volunteer applications (filter by status)
app.get('/api/admin/volunteer-applications', requireAuth, requireAdmin, async (req, res) => {
  try {
    if (req.authPayload.role !== 'Admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const status = req.query.status || null;
    let q = `
      SELECT va.app_id, va.user_id, va.desired_role, va.contact_name, va.organization_name,
             va.location_text, va.skills, va.availability, va.experience, va.motivation,
             va.consent_at, va.document_url, va.status, va.review_note, va.created_at,
             u.name AS applicant_name, u.email AS applicant_email
      FROM volunteer_application va
      INNER JOIN users u ON u.user_id = va.user_id`;
    const params = [];
    if (status) {
      q += ' WHERE va.status = ?';
      params.push(status);
    }
    q += ' ORDER BY va.created_at DESC LIMIT 200';

    const [rows] = await pool.query(q, params);
    res.json({ applications: rows });
  } catch (err) {
    console.error('Admin volunteer applications error', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Admin: review (approve/reject) a volunteer application
app.put('/api/admin/volunteer-applications/:appId/review', requireAuth, requireAdmin, async (req, res) => {
  let connection;
  try {
    const appId = req.params.appId;
    const { action, note } = req.body || {}; // 'approve' or 'reject'
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'Invalid action' });
    }
    if (note != null && String(note).length > 1000) {
      return res.status(400).json({ error: 'Review notes must be 1,000 characters or fewer.' });
    }
    const reviewNote = String(note || '').trim();
    if (action === 'reject' && !reviewNote) {
      return res.status(400).json({ error: 'Add a short review note before rejecting an application.' });
    }

    const newStatus = action === 'approve' ? 'Approved' : 'Rejected';
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [[appRow]] = await connection.query(
      `SELECT user_id, desired_role, skills, availability
       FROM volunteer_application
       WHERE app_id = ? AND status = 'Pending'
       FOR UPDATE`,
      [appId]
    );
    if (!appRow) {
      await connection.rollback();
      return res.status(404).json({ error: 'Pending application not found.' });
    }
    const roleByApplicationType = {
      'Individual Volunteer': 'Volunteer',
      Volunteer: 'Volunteer',
      'NGO / Organization': 'NGO',
      NGO: 'NGO',
      Donor: 'Donor'
    };
    const approvedRole = Object.prototype.hasOwnProperty.call(roleByApplicationType, appRow.desired_role)
      ? roleByApplicationType[appRow.desired_role]
      : null;
    if (action === 'approve' && !approvedRole) {
      await connection.rollback();
      return res.status(409).json({ error: 'This application has an unsupported applicant type. Update it before approval.' });
    }
    await connection.query(
      `UPDATE volunteer_application
       SET status = ?, review_note = ?, reviewer_id = ?, reviewed_at = NOW()
       WHERE app_id = ?`,
      [newStatus, reviewNote || null, req.authPayload.id, appId]
    );
    if (newStatus === 'Approved') {
      await connection.query(
        'UPDATE users SET role = ?, skills = ?, availability = ? WHERE user_id = ?',
        [approvedRole, appRow.skills, appRow.availability, appRow.user_id]
      );
    }
    await connection.commit();

    const title = newStatus === 'Approved'
      ? 'Community support application approved'
      : 'Community support application reviewed';
    const body = newStatus === 'Approved'
      ? `Your application was approved. Your account role is now ${approvedRole}. Sign out and back in to refresh your access.`
      : 'Your application was not approved. Sign in to read the administrator review note and update your application.';
    await createNotification(appRow.user_id, title, body);

    res.json({ success: true, message: `Application ${newStatus.toLowerCase()}` });
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Review application error', err);
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) connection.release();
  }
});

// ------------- NOTIFICATIONS -------------
app.get('/api/notifications', requireAuth, async (req, res) => {
  try {
    const uid = req.authPayload.id;
    const [rows] = await pool.query(
      'SELECT id, title, body, `read`, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      [uid]
    );
    res.json({ notifications: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/notifications/:id/read', requireAuth, async (req, res) => {
  try {
    const nid = req.params.id;
    await pool.query('UPDATE notifications SET `read` = 1 WHERE id = ?', [nid]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// mark all as read for current user
app.put('/api/notifications/mark-all-read', requireAuth, async (req, res) => {
  try {
    const uid = req.authPayload.id;
    await pool.query('UPDATE notifications SET `read` = 1 WHERE user_id = ?', [uid]);
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (err) {
    console.error('Mark-all-read error', err);
    res.status(500).json({ error: err.message });
  }
});

// ------------- CHAT (simple polling-based) -------------
// list conversations
app.get('/api/chat/conversations', requireAuth, async (req, res) => {
  try {
    const uid = req.authPayload.id;
    const [rows] = await pool.query(
      `SELECT 
         chat_id, 
         COALESCE(NULLIF(c.title, ''), CASE WHEN c.participant1 = ? THEN u2.name ELSE u1.name END) AS title,
         latest.text AS last_message,
         latest.created_at AS last_message_at,
         (SELECT COUNT(*) 
          FROM chat_messages m 
          WHERE m.chat_id = c.chat_id 
            AND m.read = 0 
            AND m.receiver_id = ?) AS unread
       FROM chat_conversations c 
       INNER JOIN users u1 ON u1.user_id = c.participant1
       INNER JOIN users u2 ON u2.user_id = c.participant2
       LEFT JOIN chat_messages latest ON latest.message_id = (
         SELECT m2.message_id
         FROM chat_messages m2
         WHERE m2.chat_id = c.chat_id
         ORDER BY m2.created_at DESC, m2.message_id DESC
         LIMIT 1
       )
       WHERE (c.participant1 = ? OR c.participant2 = ?)
         AND NOT EXISTS (
           SELECT 1 FROM blocked_users b
           WHERE (b.user_id = ? AND b.blocked_user_id = IF(c.participant1 = ?, c.participant2, c.participant1))
              OR (b.blocked_user_id = ? AND b.user_id = IF(c.participant1 = ?, c.participant2, c.participant1))
         )
       ORDER BY c.updated_at DESC`,
      [uid, uid, uid, uid, uid, uid, uid, uid]
    );
    res.json({ conversations: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// create new conversation
// body: { participantId, title }
app.post('/api/chat/conversations', requireAuth, async (req, res) => {
  try {
    const uid = req.authPayload.id;
    const { participantId, title } = req.body || {};
    if (!participantId) {
      return res.status(400).json({ error: 'participantId is required' });
    }
    if (participantId === uid) {
      return res.status(400).json({ error: 'You cannot start a conversation with yourself.' });
    }

    const [[participant]] = await pool.query('SELECT user_id FROM users WHERE user_id = ?', [participantId]);
    if (!participant) return res.status(404).json({ error: 'This person is no longer available.' });
    const [[block]] = await pool.query(
      `SELECT 1 AS blocked FROM blocked_users
       WHERE (user_id = ? AND blocked_user_id = ?)
          OR (user_id = ? AND blocked_user_id = ?)
       LIMIT 1`,
      [uid, participantId, participantId, uid]
    );
    if (block) return res.status(403).json({ error: 'Messaging is unavailable between these accounts.' });

    // reuse existing 1-1 conversation if exists
    const [existing] = await pool.query(
      `SELECT chat_id 
       FROM chat_conversations 
       WHERE (participant1 = ? AND participant2 = ?) 
          OR (participant1 = ? AND participant2 = ?)
       LIMIT 1`,
      [uid, participantId, participantId, uid]
    );

    if (existing.length) {
      return res.json({ success: true, chatId: existing[0].chat_id, reused: true });
    }

    const chatId = 'chat-' + Date.now();
    await pool.query(
      `INSERT INTO chat_conversations (chat_id, participant1, participant2, title, created_at, updated_at)
       VALUES (?, ?, ?, ?, NOW(), NOW())`,
      [chatId, uid, participantId, title || null]
    );

    res.json({ success: true, chatId, reused: false });
  } catch (err) {
    console.error('Create conversation error', err);
    res.status(500).json({ error: err.message });
  }
});

// get messages
app.get('/api/chat/:chatId/messages', requireAuth, async (req, res) => {
  try {
    const uid = req.authPayload.id;
    const chatId = req.params.chatId;
    const [[conversation]] = await pool.query(
      'SELECT participant1, participant2 FROM chat_conversations WHERE chat_id = ?',
      [chatId]
    );
    if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
    if (conversation.participant1 !== uid && conversation.participant2 !== uid) {
      return res.status(403).json({ error: 'You are not a participant in this conversation.' });
    }
    const otherId = conversation.participant1 === uid ? conversation.participant2 : conversation.participant1;
    const [[block]] = await pool.query(
      `SELECT 1 AS blocked FROM blocked_users
       WHERE (user_id = ? AND blocked_user_id = ?)
          OR (user_id = ? AND blocked_user_id = ?)
       LIMIT 1`,
      [uid, otherId, otherId, uid]
    );
    if (block) return res.status(403).json({ error: 'This conversation is unavailable because one participant blocked the other.' });

    const [rows] = await pool.query(
      `SELECT message_id AS id, sender_id, receiver_id, text, created_at, 
              (sender_id = ?) AS from_me 
       FROM chat_messages 
       WHERE chat_id = ? 
       ORDER BY created_at ASC`,
      [uid, chatId]
    );
    await pool.query(
      'UPDATE chat_messages SET `read` = 1 WHERE chat_id = ? AND receiver_id = ?',
      [chatId, uid]
    );
    res.json({ messages: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// send message
app.post('/api/chat/:chatId/messages', requireAuth, async (req, res) => {
  try {
    const chatId = req.params.chatId;
    const { text } = req.body || {};
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Message text is required' });
    }
    if (String(text).length > 4000) {
      return res.status(400).json({ error: 'Messages must be 4,000 characters or fewer.' });
    }

    const id = 'msg-' + Date.now();
    const sender = req.authPayload.id;

    const [crows] = await pool.query(
      'SELECT participant1, participant2 FROM chat_conversations WHERE chat_id = ?',
      [chatId]
    );
    if (!crows.length) return res.status(404).json({ error: 'Chat not found' });

    const conv = crows[0];
    if (conv.participant1 !== sender && conv.participant2 !== sender) {
      return res.status(403).json({ error: 'You are not a participant in this conversation.' });
    }
    const receiver = conv.participant1 === sender ? conv.participant2 : conv.participant1;
    const [[block]] = await pool.query(
      `SELECT 1 AS blocked FROM blocked_users
       WHERE (user_id = ? AND blocked_user_id = ?)
          OR (user_id = ? AND blocked_user_id = ?)
       LIMIT 1`,
      [sender, receiver, receiver, sender]
    );
    if (block) return res.status(403).json({ error: 'Messaging is unavailable between these accounts.' });

    await pool.query(
      `INSERT INTO chat_messages (message_id, chat_id, sender_id, receiver_id, text, created_at, \`read\`)
       VALUES (?, ?, ?, ?, ?, NOW(), 0)`,
      [id, chatId, sender, receiver, text.trim()]
    );
    await pool.query('UPDATE chat_conversations SET updated_at = NOW() WHERE chat_id = ?', [chatId]);

    // notification to receiver
    await createNotification(receiver, 'New Chat Message', 'You have received a new message.');

    res.json({ success: true, messageId: id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ------------- FEEDBACK -------------
// public route, but will attach user if token present
app.post('/api/feedback', verifyToken, async (req, res) => {
  try {
    const { message, rating } = req.body || {};
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Feedback message is required' });
    }

    const fid = 'fb-' + Date.now();
    const requestorId = req.user ? req.user.id : null;

    await pool.query(
      'INSERT INTO feedback (feedback_id, requestor_id, message, rating, created_at) VALUES (?, ?, ?, ?, NOW())',
      [fid, requestorId, message.trim(), rating || null]
    );

    res.json({ success: true, message: 'Thanks for your feedback' });
  } catch (err) {
    console.error('Feedback error', err);
    res.status(500).json({ error: err.message });
  }
});

// Fallback to serve index.html for SPA behaviour
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// start
app.listen(PORT, () => {
  console.log(`🔊 Unity Aid backend running on http://localhost:${PORT}`);
});
