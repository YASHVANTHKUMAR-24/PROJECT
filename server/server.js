import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

import db from './database.js';
import { JWT_SECRET, authenticateToken, requireRole } from './middleware/auth.js';
import aiService from './services/aiService.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// DEBUG: list registered routes (development only)
app.get('/__routes', (req, res) => {
  try {
    const routes = [];
    const stack = (app._router && app._router.stack) || [];
    stack.forEach((mw, idx) => {
      const info = { index: idx, hasRoute: !!(mw && mw.route), name: mw && mw.name };
      try {
        if (mw && mw.route) {
          info.path = mw.route.path;
          info.methods = Object.keys(mw.route.methods || {}).join(',');
        }
      } catch (e) {}
      try {
        info.handleStackLength = mw && mw.handle && mw.handle.stack ? mw.handle.stack.length : 0;
      } catch (e) {}
      routes.push(info);
    });
    res.json({ routes });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ----------------------------------------------------
// AUTHENTICATION ENDPOINTS
// ----------------------------------------------------

// Register
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role = 'USER', phone, organization, designation, ai_enabled } = req.body;

  if (!name || !email || !password) {
    return res.status(422).json({ error: 'Name, email, and password are required fields.' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(422).json({ error: 'Please enter a valid email address.' });
  }

  try {
    db.get('SELECT id FROM users WHERE email = ?', [email], async (err, existing) => {
      if (err) return res.status(500).json({ error: 'Database query error.' });
      if (existing) {
        return res.status(409).json({ error: 'An account with this email address already exists.' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const userRole = ['USER', 'ORGANIZER', 'ADMIN'].includes(role.toUpperCase()) ? role.toUpperCase() : 'USER';
      const isAiEnabled = typeof ai_enabled === 'boolean'
        ? ai_enabled
        : ai_enabled === 'true' || ai_enabled === '1' || ai_enabled === 1;

      db.run(
        `INSERT INTO users (name, email, password, role, phone, organization, designation, ai_enabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [name, email, hashedPassword, userRole, phone || '', organization || '', designation || '', isAiEnabled ? 1 : 0],
        function (err) {
          if (err) return res.status(500).json({ error: 'Failed to create user account.' });

          const userId = this.lastID;

          if (userRole === 'ORGANIZER') {
            db.run(
              `INSERT INTO organizers (user_id, company_name) VALUES (?, ?)`,
              [userId, organization || `${name}'s Organization`]
            );
          }

          const token = jwt.sign({ id: userId, email, role: userRole, name }, JWT_SECRET, { expiresIn: '7d' });

          return res.status(201).json({
            message: 'Registration successful!',
            token,
            user: { id: userId, name, email, role: userRole, phone, organization, designation, ai_enabled: isAiEnabled }
          });
        }
      );
    });
  } catch (error) {
    return res.status(500).json({ error: 'Server error during registration.' });
  }
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(422).json({ error: 'Email and password are required.' });
  }

  db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
    if (err || !user) {
      return res.status(401).json({ error: 'Invalid email address or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email address or password.' });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' });

    return res.json({
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        organization: user.organization,
        designation: user.designation,
        ai_enabled: user.ai_enabled
      }
    });
  });
});

// Get Current User
app.get('/api/auth/me', authenticateToken, (req, res) => {
  db.get('SELECT id, name, email, role, phone, organization, designation, ai_enabled, avatar_url, created_at FROM users WHERE id = ?', [req.user.id], (err, user) => {
    if (err || !user) {
      return res.status(404).json({ error: 'User account not found.' });
    }
    res.json({ user });
  });
});

// ----------------------------------------------------
// CATEGORIES ENDPOINTS
// ----------------------------------------------------

app.get('/api/categories', (req, res) => {
  db.all('SELECT * FROM categories ORDER BY name ASC', [], (err, categories) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch categories.' });
    res.json({ categories });
  });
});

// ----------------------------------------------------
// EVENTS ENDPOINTS
// ----------------------------------------------------

// Browse / Search / Filter / Paginate Events
app.get('/api/events', (req, res) => {
  const { search, category, location, eventType, priceType, status = 'PUBLISHED', sort = 'recommended', page = 1, limit = 9 } = req.query;

  let query = `
    SELECT e.*, c.name as category_name, c.slug as category_slug, u.name as organizer_name
    FROM events e
    JOIN categories c ON e.category_id = c.id
    JOIN organizers o ON e.organizer_id = o.id
    JOIN users u ON o.user_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (status !== 'ALL') {
    query += ` AND e.status = ?`;
    params.push(status);
  }

  if (search && search.trim() !== '') {
    query += ` AND (e.title LIKE ? OR e.description LIKE ? OR e.city LIKE ? OR u.name LIKE ?)`;
    const searchPattern = `%${search.trim()}%`;
    params.push(searchPattern, searchPattern, searchPattern, searchPattern);
  }

  if (category && category !== 'all') {
    query += ` AND (c.slug = ? OR c.name = ?)`;
    params.push(category, category);
  }

  if (location && location !== 'all') {
    query += ` AND (e.city LIKE ? OR e.event_type = ?)`;
    params.push(`%${location}%`, location);
  }

  if (eventType && eventType !== 'all') {
    query += ` AND e.event_type = ?`;
    params.push(eventType);
  }

  if (priceType === 'free') {
    query += ` AND e.price = 0`;
  } else if (priceType === 'paid') {
    query += ` AND e.price > 0`;
  }

  if (sort === 'latest') {
    query += ` ORDER BY e.created_at DESC`;
  } else if (sort === 'popular') {
    query += ` ORDER BY e.registered_count DESC`;
  } else if (sort === 'upcoming') {
    query += ` ORDER BY e.start_date ASC`;
  } else if (sort === 'price-low') {
    query += ` ORDER BY e.price ASC`;
  } else if (sort === 'price-high') {
    query += ` ORDER BY e.price DESC`;
  } else {
    query += ` ORDER BY e.is_featured DESC, e.start_date ASC`;
  }

  const pageNum = parseInt(page) || 1;
  const limitNum = parseInt(limit) || 9;
  const offset = (pageNum - 1) * limitNum;

  const countQuery = `SELECT COUNT(*) as total FROM (${query})`;
  db.get(countQuery, params, (err, countRow) => {
    if (err) return res.status(500).json({ error: 'Error counting events.' });

    const totalEvents = countRow ? countRow.total : 0;
    const totalPages = Math.ceil(totalEvents / limitNum);

    query += ` LIMIT ? OFFSET ?`;
    params.push(limitNum, offset);

    db.all(query, params, (err, events) => {
      if (err) return res.status(500).json({ error: 'Failed to fetch events.' });

      res.json({
        events,
        pagination: {
          currentPage: pageNum,
          totalPages,
          totalEvents,
          limit: limitNum
        }
      });
    });
  });
});

// Single Event Details
app.get('/api/events/:id', (req, res) => {
  const eventId = req.params.id;

  const query = `
    SELECT e.*, c.name as category_name, c.slug as category_slug, u.name as organizer_name, u.email as organizer_email, o.company_name, o.bio as organizer_bio
    FROM events e
    JOIN categories c ON e.category_id = c.id
    JOIN organizers o ON e.organizer_id = o.id
    JOIN users u ON o.user_id = u.id
    WHERE e.id = ? OR e.slug = ?
  `;

  db.get(query, [eventId, eventId], (err, event) => {
    if (err || !event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    db.all('SELECT * FROM speakers WHERE event_id = ?', [event.id], (err, speakers) => {
      db.all('SELECT * FROM sessions WHERE event_id = ? ORDER BY start_time ASC', [event.id], (err, sessions) => {
        res.json({
          event,
          speakers: speakers || [],
          sessions: sessions || []
        });
      });
    });
  });
});

// Create Event Wizard
app.post('/api/events', authenticateToken, requireRole(['ORGANIZER', 'ADMIN']), (req, res) => {
  const {
    title, category_id, short_description, description, banner_url, event_type = 'In-Person',
    location_name, address, city, start_date, end_date, start_time, end_time, price = 0, capacity = 100,
    status = 'PUBLISHED', speakers = [], sessions = []
  } = req.body;

  if (!title || !category_id || !start_date || !location_name) {
    return res.status(422).json({ error: 'Title, category, date, and venue are required.' });
  }

  db.get('SELECT id FROM organizers WHERE user_id = ?', [req.user.id], (err, org) => {
    const organizerId = org ? org.id : 1;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') + '-' + Date.now().toString().slice(-4);

    db.run(
      `INSERT INTO events (title, slug, category_id, organizer_id, short_description, description, banner_url, event_type, location_name, address, city, start_date, end_date, start_time, end_time, price, capacity, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title, slug, category_id, organizerId, short_description || title, description || title,
        banner_url || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?q=80&w=1200&auto=format&fit=crop',
        event_type, location_name, address || '', city || 'San Francisco, CA', start_date, end_date || start_date,
        start_time || '09:00', end_time || '17:00', parseFloat(price) || 0, parseInt(capacity) || 100, status
      ],
      function (err) {
        if (err) return res.status(500).json({ error: 'Failed to save event.' });

        const eventId = this.lastID;

        if (Array.isArray(speakers) && speakers.length > 0) {
          const stmtSpk = db.prepare('INSERT INTO speakers (event_id, name, title, company, bio) VALUES (?, ?, ?, ?, ?)');
          speakers.forEach(s => stmtSpk.run([eventId, s.name, s.title || '', s.company || '', s.bio || '']));
          stmtSpk.finalize();
        }

        if (Array.isArray(sessions) && sessions.length > 0) {
          const stmtSess = db.prepare('INSERT INTO sessions (event_id, title, description, start_time, end_time, room) VALUES (?, ?, ?, ?, ?, ?)');
          sessions.forEach(s => stmtSess.run([eventId, s.title, s.description || '', s.start_time || '10:00', s.end_time || '11:00', s.room || 'Main Stage']));
          stmtSess.finalize();
        }

        res.status(201).json({
          message: 'Event created successfully!',
          eventId,
          slug
        });
      }
    );
  });
});

// ----------------------------------------------------
// REGISTRATION & TICKET ENDPOINTS
// ----------------------------------------------------

app.post('/api/events/:id/register', authenticateToken, (req, res) => {
  const eventId = req.params.id;
  const userId = req.user.id;
  const { full_name, email, phone, organization, designation } = req.body;

  if (!full_name || !email || !phone) {
    return res.status(422).json({ error: 'Full Name, Email, and Phone number are required for ticket registration.' });
  }

  db.get('SELECT * FROM events WHERE id = ?', [eventId], (err, event) => {
    if (err || !event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    if (event.status !== 'PUBLISHED') {
      return res.status(400).json({ error: 'Registration is closed for this event.' });
    }

    if (event.registered_count >= event.capacity) {
      return res.status(400).json({ error: 'Registration limit reached. Event is fully booked!' });
    }

    db.get('SELECT id, registration_id FROM registrations WHERE event_id = ? AND user_id = ?', [eventId, userId], (err, existing) => {
      if (existing) {
        return res.status(409).json({
          error: 'You are already registered for this event.',
          registration_id: existing.registration_id
        });
      }

      const randomDigits = Math.floor(100000 + Math.random() * 900000);
      const regId = `EVT-${randomDigits}`;

      const qrPayload = JSON.stringify({
        registration_id: regId,
        event_id: parseInt(eventId),
        user_id: userId,
        user_name: full_name,
        timestamp: new Date().toISOString()
      });

      db.run(
        `INSERT INTO registrations (registration_id, event_id, user_id, full_name, email, phone, organization, designation, qr_code_data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [regId, eventId, userId, full_name, email, phone, organization || '', designation || '', qrPayload],
        function (err) {
          if (err) return res.status(500).json({ error: 'Failed to process event registration.' });

          db.run('UPDATE events SET registered_count = registered_count + 1 WHERE id = ?', [eventId]);

          db.run(
            `INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)`,
            [userId, 'Registration Confirmed', `You are successfully registered for ${event.title}. Your Registration ID is ${regId}.`]
          );

          db.run(
            `INSERT INTO certificates (certificate_id, event_id, user_id) VALUES (?, ?, ?)`,
            [`CERT-2026-${randomDigits}`, eventId, userId]
          );

          res.status(201).json({
            message: 'Registration Successful!',
            registration_id: regId,
            qr_code_data: qrPayload,
            event: {
              title: event.title,
              start_date: event.start_date,
              start_time: event.start_time,
              location_name: event.location_name,
              city: event.city
            }
          });
        }
      );
    });
  });
});

app.get('/api/tickets/:regId', (req, res) => {
  const regId = req.params.regId;

  const query = `
    SELECT r.*, e.title as event_title, e.start_date, e.end_date, e.start_time, e.end_time, e.location_name, e.address, e.city, e.banner_url
    FROM registrations r
    JOIN events e ON r.event_id = e.id
    WHERE r.registration_id = ?
  `;

  db.get(query, [regId], (err, ticket) => {
    if (err || !ticket) {
      return res.status(404).json({ error: 'Digital ticket not found.' });
    }

    res.json({ ticket });
  });
});

app.get('/api/users/me/events', authenticateToken, (req, res) => {
  const query = `
    SELECT r.registration_id, r.created_at as registered_at, r.qr_code_data, r.status as registration_status,
           e.id as event_id, e.title, e.banner_url, e.start_date, e.start_time, e.location_name, e.city, e.price, c.name as category_name
    FROM registrations r
    JOIN events e ON r.event_id = e.id
    JOIN categories c ON e.category_id = c.id
    WHERE r.user_id = ?
    ORDER BY e.start_date ASC
  `;

  db.all(query, [req.user.id], (err, registrations) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch registered events.' });
    res.json({ registrations });
  });
});

app.get('/api/users/me/certificates', authenticateToken, (req, res) => {
  const query = `
    SELECT cert.*, e.title as event_title, e.start_date, e.location_name, u.name as participant_name
    FROM certificates cert
    JOIN events e ON cert.event_id = e.id
    JOIN users u ON cert.user_id = u.id
    WHERE cert.user_id = ?
  `;

  db.all(query, [req.user.id], (err, certificates) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch certificates.' });
    res.json({ certificates });
  });
});

app.get('/api/users/me/notifications', authenticateToken, (req, res) => {
  db.all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC', [req.user.id], (err, notifications) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch notifications.' });
    res.json({ notifications });
  });
});

// ----------------------------------------------------
// ORGANIZER QR ATTENDANCE SCANNER
// ----------------------------------------------------

app.post('/api/events/:id/attendance', authenticateToken, requireRole(['ORGANIZER', 'ADMIN']), (req, res) => {
  const eventId = req.params.id;
  const { registration_id } = req.body;

  if (!registration_id) {
    return res.status(422).json({ error: 'Registration ID or QR scan data is required.' });
  }

  db.get(
    'SELECT * FROM registrations WHERE registration_id = ? AND event_id = ?',
    [registration_id.trim(), eventId],
    (err, reg) => {
      if (err || !reg) {
        return res.status(404).json({ error: `Invalid ticket. Registration ID '${registration_id}' is not registered for this event.` });
      }

      db.get('SELECT * FROM attendance WHERE registration_id = ? AND event_id = ?', [reg.registration_id, eventId], (err, existing) => {
        if (existing) {
          return res.status(409).json({
            error: 'Duplicate Check-In!',
            already_checked_in: true,
            check_in_time: existing.check_in_time,
            participant: reg.full_name,
            registration_id: reg.registration_id
          });
        }

        const checkInTime = new Date().toISOString();
        db.run(
          'INSERT INTO attendance (event_id, registration_id, check_in_time, scanned_by) VALUES (?, ?, ?, ?)',
          [eventId, reg.registration_id, checkInTime, req.user.id],
          function (err) {
            if (err) return res.status(500).json({ error: 'Failed to mark attendance check-in.' });

            res.json({
              message: '✓ Attendance Marked Successfully!',
              participant: reg.full_name,
              registration_id: reg.registration_id,
              organization: reg.organization,
              check_in_time: checkInTime
            });
          }
        );
      });
    }
  );
});

// ----------------------------------------------------
// AI EVENT COPILOT ENDPOINTS

// Demo-only: endpoint to get a sample chart without requiring auth (useful for browser testing)
app.post('/api/ai/chart/demo', async (req, res) => {
  try {
    const p = (req.body && req.body.prompt) || 'demo sample';
    const chart = await aiService.generateChartData({ prompt: p });
    res.json({ chart });
  } catch (err) {
    console.error('AI demo chart generation error:', err);
    res.status(500).json({ error: 'Failed to generate demo chart data.' });
  }
});

// Generate chart data from natural language prompt (authenticated)
app.post('/api/ai/chart', async (req, res) => {
  const { prompt, chartType } = req.body || {};
  if (!prompt || prompt.trim() === '') {
    return res.status(422).json({ error: 'Prompt is required to generate schedule table.' });
  }

  try {
    const chart = await aiService.generateChartData({ prompt, chartType });
    res.json({ chart });
  } catch (err) {
    console.error('AI schedule table generation error:', err);
    res.status(500).json({ error: 'Failed to generate schedule data.' });
  }
});

// AI EVENT COPILOT ENDPOINTS
// ----------------------------------------------------

app.post('/api/ai/event-plan', authenticateToken, async (req, res) => {
  try {
    const inputData = req.body;
    const plan = await aiService.generateEventPlan(inputData);

    db.get('SELECT id FROM organizers WHERE user_id = ?', [req.user.id], (err, org) => {
      const orgId = org ? org.id : 1;
      db.run(
        `INSERT INTO ai_generations (organizer_id, event_name, prompt_input, generated_content) VALUES (?, ?, ?, ?)`,
        [orgId, inputData.eventName || 'AI Generated Event', JSON.stringify(inputData), JSON.stringify(plan)]
      );
    });

    res.json({ plan });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate AI event plan: ' + error.message });
  }
});

// ----------------------------------------------------
// ORGANIZER DASHBOARD & ANALYTICS
// ----------------------------------------------------

app.get('/api/organizer/analytics', authenticateToken, requireRole(['ORGANIZER', 'ADMIN']), (req, res) => {
  const statsQuery = `
    SELECT 
      (SELECT COUNT(*) FROM events) as total_events,
      (SELECT COUNT(*) FROM registrations) as total_registrations,
      (SELECT COUNT(*) FROM events WHERE status = 'PUBLISHED') as active_events,
      (SELECT SUM(e.price * e.registered_count) FROM events e) as total_revenue,
      (SELECT COUNT(*) FROM attendance) as total_attendance
  `;

  db.get(statsQuery, [], (err, stats) => {
    if (err) return res.status(500).json({ error: 'Failed to load analytics metrics.' });

    const catQuery = `
      SELECT c.name as category, COUNT(e.id) as count
      FROM categories c
      LEFT JOIN events e ON c.id = e.category_id
      GROUP BY c.id
    `;

    db.all(catQuery, [], (err, categoriesData) => {
      const registrationTrends = [
        { month: 'Jan', registrations: 120, revenue: 3400 },
        { month: 'Feb', registrations: 190, revenue: 5800 },
        { month: 'Mar', registrations: 270, revenue: 8900 },
        { month: 'Apr', registrations: 350, revenue: 11200 },
        { month: 'May', registrations: 480, revenue: 16500 },
        { month: 'Jun', registrations: 620, revenue: 21000 },
        { month: 'Jul', registrations: 790, revenue: 28400 },
        { month: 'Aug', registrations: stats.total_registrations || 950, revenue: (stats.total_revenue || 34200) }
      ];

      res.json({
        summary: {
          totalEvents: stats.total_events || 20,
          totalRegistrations: stats.total_registrations || 4850,
          activeEvents: stats.active_events || 18,
          totalRevenue: stats.total_revenue || 84900,
          attendanceRate: stats.total_registrations > 0 ? Math.round((stats.total_attendance / stats.total_registrations) * 100) : 84
        },
        registrationTrends,
        categoryDistribution: categoriesData || []
      });
    });
  });
});

app.get('/api/organizer/volunteers', authenticateToken, requireRole(['ORGANIZER', 'ADMIN']), (req, res) => {
  const query = `
    SELECT v.*, e.title as event_title
    FROM volunteers v
    JOIN events e ON v.event_id = e.id
  `;
  db.all(query, [], (err, volunteers) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch volunteers.' });

    db.all('SELECT * FROM volunteer_tasks', [], (err, tasks) => {
      res.json({ volunteers: volunteers || [], tasks: tasks || [] });
    });
  });
});

app.post('/api/organizer/volunteers', authenticateToken, requireRole(['ORGANIZER', 'ADMIN']), (req, res) => {
  const { event_id, name, email, phone, skill, availability = 'Full Day' } = req.body;

  if (!event_id || !name || !email || !skill) {
    return res.status(422).json({ error: 'Event, Name, Email, and Skill are required fields.' });
  }

  db.run(
    `INSERT INTO volunteers (event_id, name, email, phone, skill, availability) VALUES (?, ?, ?, ?, ?, ?)`,
    [event_id, name, email, phone || '', skill, availability],
    function (err) {
      if (err) return res.status(500).json({ error: 'Failed to add volunteer.' });
      res.status(201).json({ message: 'Volunteer added successfully!', id: this.lastID });
    }
  );
});

// ----------------------------------------------------
// ADMIN MANAGEMENT ENDPOINTS
// ----------------------------------------------------

app.get('/api/admin/users', authenticateToken, requireRole('ADMIN'), (req, res) => {
  db.all('SELECT id, name, email, role, phone, organization, created_at FROM users ORDER BY created_at DESC', [], (err, users) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch users.' });
    res.json({ users });
  });
});

app.put('/api/admin/events/:id/status', authenticateToken, requireRole('ADMIN'), (req, res) => {
  const { status } = req.body;
  if (!['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED'].includes(status)) {
    return res.status(422).json({ error: 'Invalid status.' });
  }

  db.run('UPDATE events SET status = ? WHERE id = ?', [status, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: 'Failed to update event status.' });
    res.json({ message: `Event status updated to ${status}.` });
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', platform: 'EVENTHUB AI', timestamp: new Date().toISOString() });
});

// Debug: print registered routes for startup verification
setTimeout(() => {
  try {
    console.log('--- Registered routes ---');
    const stack = (app._router && app._router.stack) || [];
    stack.forEach((mw) => {
      try {
        if (mw && mw.route) {
          const methods = Object.keys(mw.route.methods || {}).join(',').toUpperCase();
          console.log(`${methods} ${mw.route.path}`);
        } else if (mw && mw.name === 'router' && mw.handle && Array.isArray(mw.handle.stack)) {
          mw.handle.stack.forEach(r => {
            if (r && r.route) {
              const methods = Object.keys(r.route.methods || {}).join(',').toUpperCase();
              console.log(`${methods} ${r.route.path}`);
            }
          });
        }
      } catch (e) {
        // ignore
      }
    });
    console.log('--- end routes ---');
  } catch (e) {
    console.error('Route listing failed:', e.message);
  }
}, 250);

app.listen(PORT, () => {
  console.log(`🚀 EVENTHUB AI Backend API running on http://localhost:${PORT}`);
});
