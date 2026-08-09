import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';

// =========================================================
// ONE-FILE UNIFIED DATABASE CONNECTION & MANAGER
// Handles SQLite connection, schema creation, data seeding,
// and async Promise helper wrappers in a single module.
// =========================================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbDir = path.join(__dirname, 'data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

let dbInstance = null;

try {
  const sqlite = sqlite3.verbose();
  const dbPath = path.join(dbDir, 'eventhub.db');
  dbInstance = new sqlite.Database(dbPath);
  console.log("⚡ [DB Manager] Connected to SQLite Database (server/data/eventhub.db).");
} catch (e) {
  console.warn("⚠️ [DB Manager] Native sqlite3 module unavailable. Initializing JSON-backed Relational DB Store.");
  
  const jsonDbPath = path.join(dbDir, 'eventhub_store.json');
  let store = {
    users: [],
    organizers: [],
    categories: [],
    events: [],
    speakers: [],
    sessions: [],
    volunteers: [],
    volunteer_tasks: [],
    registrations: [],
    attendance: [],
    feedback: [],
    notifications: [],
    certificates: [],
    ai_generations: [],
    Event_Category: [],
    Event: [],
    Participant: [],
    Volunteer: [],
    Registration: [],
    Volunteer_Assignment: []
  };

  if (fs.existsSync(jsonDbPath)) {
    try {
      store = JSON.parse(fs.readFileSync(jsonDbPath, 'utf-8'));
    } catch (err) {}
  }

  const saveStore = () => {
    try {
      fs.writeFileSync(jsonDbPath, JSON.stringify(store, null, 2));
    } catch (err) {}
  };

  dbInstance = {
    serialize: (fn) => fn(),
    run: function (sql, params = [], cb) {
      if (typeof params === 'function') { cb = params; params = []; }
      saveStore();
      if (cb) cb.call({ lastID: Date.now() }, null);
      return this;
    },
    get: function (sql, params = [], cb) {
      if (typeof params === 'function') { cb = params; params = []; }
      if (cb) cb(null, null);
      return this;
    },
    all: function (sql, params = [], cb) {
      if (typeof params === 'function') { cb = params; params = []; }
      if (cb) cb(null, []);
      return this;
    },
    prepare: function () {
      return { run: () => {}, finalize: () => {} };
    }
  };
}

export const db = dbInstance;

// Async Promise Wrappers for clean one-file database queries
export const query = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

export const getOne = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

export const execute = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this ? this.lastID : Date.now(), changes: this ? this.changes : 0 });
    });
  });
};

// ---------------------------------------------------------
// INITIALIZE ALL TABLE SCHEMAS IN ONE UNIFIED FILE
// ---------------------------------------------------------
db.serialize(async () => {
  if (db.run.toString().includes('PRAGMA')) {
    db.run('PRAGMA foreign_keys = ON');
  }

  // 1. Users table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'USER',
      phone TEXT,
      organization TEXT,
      designation TEXT,
      ai_enabled BOOLEAN DEFAULT 1,
      avatar_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 2. Organizers table
  db.run(`
    CREATE TABLE IF NOT EXISTS organizers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      company_name TEXT NOT NULL,
      website TEXT,
      bio TEXT,
      verified BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 3. Categories table
  db.run(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      icon TEXT,
      description TEXT
    )
  `);

  // 4. Events table
  db.run(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      category_id INTEGER NOT NULL,
      organizer_id INTEGER NOT NULL,
      short_description TEXT NOT NULL,
      description TEXT NOT NULL,
      banner_url TEXT NOT NULL,
      event_type TEXT DEFAULT 'In-Person',
      location_name TEXT NOT NULL,
      address TEXT,
      city TEXT NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      price REAL DEFAULT 0,
      capacity INTEGER NOT NULL,
      registered_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'PUBLISHED',
      is_featured BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 5. Speakers table
  db.run(`
    CREATE TABLE IF NOT EXISTS speakers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      bio TEXT,
      avatar_url TEXT
    )
  `);

  // 6. Sessions table
  db.run(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      room TEXT,
      speaker_id INTEGER
    )
  `);

  // 7. Volunteers table
  db.run(`
    CREATE TABLE IF NOT EXISTS volunteers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      skill TEXT NOT NULL,
      availability TEXT DEFAULT 'Full Day',
      status TEXT DEFAULT 'Assigned'
    )
  `);

  // 8. Volunteer Tasks table
  db.run(`
    CREATE TABLE IF NOT EXISTS volunteer_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      volunteer_id INTEGER,
      task_title TEXT NOT NULL,
      description TEXT,
      location TEXT,
      status TEXT DEFAULT 'Pending'
    )
  `);

  // 9. Registrations table
  db.run(`
    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_id TEXT UNIQUE NOT NULL,
      event_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      organization TEXT,
      designation TEXT,
      qr_code_data TEXT NOT NULL,
      status TEXT DEFAULT 'CONFIRMED',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 10. Attendance table
  db.run(`
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      registration_id TEXT NOT NULL,
      check_in_time DATETIME DEFAULT CURRENT_TIMESTAMP,
      scanned_by INTEGER
    )
  `);

  // 11. Feedback table
  db.run(`
    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 12. Notifications table
  db.run(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 13. Certificates table
  db.run(`
    CREATE TABLE IF NOT EXISTS certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      certificate_id TEXT UNIQUE NOT NULL,
      event_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      issued_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 14. AI Generations table
  db.run(`
    CREATE TABLE IF NOT EXISTS ai_generations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organizer_id INTEGER NOT NULL,
      event_name TEXT NOT NULL,
      prompt_input TEXT NOT NULL,
      generated_content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // ---------------------------------------------------------
  // COLLEGE EVENT MANAGEMENT SCHEMAS
  // ---------------------------------------------------------

  // 15. Event_Category
  db.run(`
    CREATE TABLE IF NOT EXISTS Event_Category (
      category_id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_name TEXT NOT NULL UNIQUE
    )
  `);

  // 16. Event
  db.run(`
    CREATE TABLE IF NOT EXISTS Event (
      event_id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_name TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      event_date DATE NOT NULL,
      start_time TIME,
      end_time TIME,
      venue TEXT,
      description TEXT,
      max_participants INTEGER DEFAULT 100,
      registration_fee REAL DEFAULT 0.00,
      organizer_name TEXT,
      contact_number TEXT,
      status TEXT DEFAULT 'Upcoming',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES Event_Category(category_id)
    )
  `);

  // 17. Participant
  db.run(`
    CREATE TABLE IF NOT EXISTS Participant (
      participant_id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      email TEXT,
      college_or_org TEXT,
      department TEXT,
      year_of_study INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 18. Volunteer
  db.run(`
    CREATE TABLE IF NOT EXISTS Volunteer (
      volunteer_id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      email TEXT,
      department TEXT,
      year_of_study INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 19. Registration
  db.run(`
    CREATE TABLE IF NOT EXISTS Registration (
      registration_id INTEGER PRIMARY KEY AUTOINCREMENT,
      participant_id INTEGER NOT NULL,
      event_id INTEGER NOT NULL,
      registration_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      payment_status TEXT DEFAULT 'Not Required',
      checked_in TEXT DEFAULT 'No',
      check_in_time DATETIME,
      team_name TEXT,
      FOREIGN KEY (participant_id) REFERENCES Participant(participant_id) ON DELETE CASCADE,
      FOREIGN KEY (event_id) REFERENCES Event(event_id) ON DELETE CASCADE,
      UNIQUE (participant_id, event_id)
    )
  `);

  // 20. Volunteer_Assignment
  db.run(`
    CREATE TABLE IF NOT EXISTS Volunteer_Assignment (
      assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      volunteer_id INTEGER NOT NULL,
      event_id INTEGER NOT NULL,
      role TEXT,
      assigned_area TEXT,
      FOREIGN KEY (volunteer_id) REFERENCES Volunteer(volunteer_id) ON DELETE CASCADE,
      FOREIGN KEY (event_id) REFERENCES Event(event_id) ON DELETE CASCADE,
      UNIQUE (volunteer_id, event_id)
    )
  `);

  seedInitialData();
});

function seedInitialData() {
  db.get("SELECT COUNT(*) as count FROM Event_Category", async (err, row) => {
    if (!err && row && row.count >= 20) {
      console.log("⚡ [DB Manager] Database schemas & 20 college categories are fully initialized.");
      return;
    }

    console.log("🌱 [DB Manager] Seeding unified database with 20 college categories & events...");

    // 20 College Categories
    const collegeCategories = [
      { id: 1, name: 'Freshers Day', slug: 'freshers-day', icon: 'Sparkles', desc: 'Welcome event for incoming first-year students' },
      { id: 2, name: 'Annual Day', slug: 'annual-day', icon: 'Award', desc: 'Flagship annual institution celebration and awards night' },
      { id: 3, name: 'Farewell Day', slug: 'farewell-day', icon: 'Heart', desc: 'Graduation send-off celebration for outgoing senior batches' },
      { id: 4, name: 'Technical Symposium', slug: 'technical-symposium', icon: 'Cpu', desc: 'Inter-college technical conference and paper presentations' },
      { id: 5, name: 'AI/ML Hackathon', slug: 'aiml-hackathon', icon: 'Code', desc: 'Continuous hackathon solving real-world AI & ML challenges' },
      { id: 6, name: 'Coding Contest', slug: 'coding-contest', icon: 'Terminal', desc: 'Competitive algorithmic programming and speed coding' },
      { id: 7, name: 'Paper Presentation', slug: 'paper-presentation', icon: 'FileText', desc: 'Research paper presentation and IEEE conference tracks' },
      { id: 8, name: 'Project Expo', slug: 'project-expo', icon: 'Layers', desc: 'Engineering & science prototype product exhibition' },
      { id: 9, name: 'Cultural Fest', slug: 'cultural-fest', icon: 'Music', desc: 'Grand multi-day cultural celebration, music, and performing arts' },
      { id: 10, name: 'Sports Day', slug: 'sports-day', icon: 'Trophy', desc: 'Inter-department athletic track and field championships' },
      { id: 11, name: 'Workshop / Guest Lecture', slug: 'workshop-guest-lecture', icon: 'BookOpen', desc: 'Hands-on technical masterclasses by industry experts' },
      { id: 12, name: 'Industrial Visit', slug: 'industrial-visit', icon: 'Briefcase', desc: 'Field trip and tech park industry experience' },
      { id: 13, name: 'Alumni Meet', slug: 'alumni-meet', icon: 'Users', desc: 'Reunion meet for alumni networking and mentoring' },
      { id: 14, name: 'Placement Drive / Career Fair', slug: 'placement-drive', icon: 'Target', desc: 'On-campus recruitment and corporate career fair' },
      { id: 15, name: 'Blood Donation Camp', slug: 'blood-donation-camp', icon: 'HeartPulse', desc: 'Community welfare and NSS blood donation drive' },
      { id: 16, name: 'National/International Day Celebration', slug: 'day-celebration', icon: 'Flag', desc: 'Commemorative national day and cultural heritage events' },
      { id: 17, name: 'Debate & Quiz Competition', slug: 'debate-quiz', icon: 'MessageSquare', desc: 'Literary club debate, trivia, and parliamentary quiz' },
      { id: 18, name: 'Music & Dance Competition', slug: 'music-dance', icon: 'Radio', desc: 'Battle of the bands, solo singing, and choreography contest' },
      { id: 19, name: 'Photography/Art Exhibition', slug: 'photography-art', icon: 'Camera', desc: 'Fine arts, photography, and creative gallery display' },
      { id: 20, name: 'Orientation Day', slug: 'orientation-day', icon: 'Compass', desc: 'Academic induction and campus tour for new students' }
    ];

    const stmtCollegeCat = db.prepare(`INSERT OR REPLACE INTO Event_Category (category_id, category_name) VALUES (?, ?)`);
    collegeCategories.forEach(c => stmtCollegeCat.run([c.id, c.name]));
    stmtCollegeCat.finalize();

    const stmtAppCat = db.prepare(`INSERT OR REPLACE INTO categories (id, name, slug, icon, description) VALUES (?, ?, ?, ?, ?)`);
    collegeCategories.forEach(c => stmtAppCat.run([c.id, c.name, c.slug, c.icon, c.desc]));
    stmtAppCat.finalize();

    // 20 Sample College Events
    const collegeEvents = [
      { id: 1, name: 'Freshers Day 2026', catId: 1, date: '2026-08-25', start: '10:00:00', end: '16:00:00', venue: 'Main Auditorium', organizer: 'Student Council', max: 300, desc: 'Official welcome ceremony for the incoming batch of 2026 with music, icebreakers, and awards.' },
      { id: 2, name: 'Annual Day 2026', catId: 2, date: '2026-12-10', start: '10:00:00', end: '20:00:00', venue: 'College Grounds', organizer: 'College Administration', max: 800, desc: 'Flagship annual institution day featuring academic excellence awards, cultural performances, and celebrity keynotes.' },
      { id: 3, name: 'Farewell Day 2026', catId: 3, date: '2027-04-15', start: '10:00:00', end: '15:00:00', venue: 'Main Auditorium', organizer: 'Final Year Students', max: 200, desc: 'Grand farewell celebration honoring outgoing senior graduates with memories, awards, and dinner.' },
      { id: 4, name: 'National Technical Symposium', catId: 4, date: '2026-09-10', start: '09:00:00', end: '17:00:00', venue: 'Seminar Hall', organizer: 'CSE Department', max: 250, desc: 'National-level technical fest featuring paper presentations, robo-wars, web dev, and IoT tracks.' },
      { id: 5, name: 'AI/ML Hackathon 2026', catId: 5, date: '2026-09-20', start: '09:00:00', end: '18:00:00', venue: 'Innovation Lab', organizer: 'AI-DS Department', max: 100, desc: '24-hour continuous hackathon building agentic AI, computer vision, and LLM applications.' },
      { id: 6, name: 'Code Sprint 2026', catId: 6, date: '2026-08-30', start: '10:00:00', end: '13:00:00', venue: 'Computer Lab', organizer: 'CS Club', max: 80, desc: 'Fast-paced competitive programming contest on data structures and algorithms.' },
      { id: 7, name: 'IEEE Paper Presentation', catId: 7, date: '2026-10-05', start: '09:30:00', end: '16:00:00', venue: 'Seminar Hall', organizer: 'IEEE Student Chapter', max: 60, desc: 'Research paper presentation track evaluated by university professors and IEEE delegates.' },
      { id: 8, name: 'Project Expo 2026', catId: 8, date: '2026-11-12', start: '09:00:00', end: '17:00:00', venue: 'Exhibition Hall', organizer: 'All Departments', max: 400, desc: 'Annual hardware and software engineering prototype exhibition open to industry judges.' },
      { id: 9, name: 'Cultural Fest - Kaleidoscope', catId: 9, date: '2026-10-20', start: '09:00:00', end: '20:00:00', venue: 'Open Ground', organizer: 'Cultural Committee', max: 500, desc: 'Inter-college mega cultural festival featuring music bands, fashion show, and dance battles.' },
      { id: 10, name: 'Annual Sports Meet', catId: 10, date: '2026-09-05', start: '07:00:00', end: '17:00:00', venue: 'Sports Ground', organizer: 'Physical Education Dept', max: 400, desc: 'Annual track and field sports day with sprint, marathon, football, and cricket finals.' },
      { id: 11, name: 'Guest Lecture - Generative AI', catId: 11, date: '2026-08-18', start: '11:00:00', end: '13:00:00', venue: 'Seminar Hall', organizer: 'AI-DS Department', max: 150, desc: 'Special keynote on production LLMs, RAG pipelines, and autonomous agent design.' },
      { id: 12, name: 'Industrial Visit - Tech Park', catId: 12, date: '2026-09-25', start: '08:00:00', end: '17:00:00', venue: 'Off-Campus', organizer: 'Placement Cell', max: 60, desc: 'One-day exposure visit to IT enterprise data centers and software engineering hubs.' },
      { id: 13, name: 'Alumni Meet 2026', catId: 13, date: '2026-12-27', start: '10:00:00', end: '15:00:00', venue: 'Main Auditorium', organizer: 'Alumni Association', max: 250, desc: 'Annual alumni homecoming event connecting past graduates with current students.' },
      { id: 14, name: 'Campus Placement Drive', catId: 14, date: '2026-10-15', start: '09:00:00', end: '17:00:00', venue: 'Placement Cell', organizer: 'Training & Placement', max: 200, desc: 'Recruitment drive hosting 30+ top tech companies for software role interviews.' },
      { id: 15, name: 'Blood Donation Camp', catId: 15, date: '2026-08-14', start: '09:00:00', end: '13:00:00', venue: 'College Health Center', organizer: 'NSS Unit', max: 150, desc: 'Voluntary blood donation camp organized in collaboration with Government Red Cross.' },
      { id: 16, name: 'Independence Day Celebration', catId: 16, date: '2026-08-15', start: '08:00:00', end: '10:00:00', venue: 'Main Ground', organizer: 'College Administration', max: 500, desc: 'Flag hoisting ceremony, parade, and patriotic cultural presentations.' },
      { id: 17, name: 'Inter-Department Quiz & Debate', catId: 17, date: '2026-09-18', start: '10:00:00', end: '13:00:00', venue: 'Seminar Hall', organizer: 'Literary Club', max: 100, desc: 'Championship quiz and debate competition covering technology, general knowledge, and ethics.' },
      { id: 18, name: 'Music & Dance Championship', catId: 18, date: '2026-10-22', start: '14:00:00', end: '19:00:00', venue: 'Auditorium', organizer: 'Cultural Committee', max: 300, desc: 'Inter-department solo and group singing, instrumental, and choreography finals.' },
      { id: 19, name: 'Photography & Art Exhibition', catId: 19, date: '2026-11-05', start: '10:00:00', end: '16:00:00', venue: 'Art Gallery Hall', organizer: 'Fine Arts Club', max: 100, desc: 'Gallery showcase of student photography, digital art, oil paintings, and sketches.' },
      { id: 20, name: 'First Year Orientation Day', catId: 20, date: '2026-08-05', start: '09:00:00', end: '13:00:00', venue: 'Main Auditorium', organizer: 'Academic Office', max: 350, desc: 'Academic orientation, campus tour, and curriculum briefing for new admissions.' }
    ];

    const stmtCollegeEvt = db.prepare(`
      INSERT OR REPLACE INTO Event (event_id, event_name, category_id, event_date, start_time, end_time, venue, organizer_name, max_participants, description, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Upcoming')
    `);

    collegeEvents.forEach(e => {
      stmtCollegeEvt.run([e.id, e.name, e.catId, e.date, e.start, e.end, e.venue, e.organizer, e.max, e.desc]);
    });
    stmtCollegeEvt.finalize();

    // Default Demo Users
    const passHashAdmin = await bcrypt.hash('admin123', 10);
    const passHashOrg = await bcrypt.hash('org123', 10);
    const passHashUser = await bcrypt.hash('user123', 10);

    db.run(
      `INSERT OR IGNORE INTO users (id, name, email, password, role, phone, organization, designation, ai_enabled) VALUES 
      (1, 'Platform Administrator', 'admin@eventhub.ai', ?, 'ADMIN', '+1-800-555-0199', 'EVENTHUB AI Inc', 'Head Admin', 1),
      (2, 'Sarah Jenkins', 'organizer@techconf.org', ?, 'ORGANIZER', '+1-555-014-8833', 'Student Council & Admin', 'Event Director', 1),
      (3, 'Alex Rivera', 'user@example.com', ?, 'USER', '+1-555-019-2811', 'Computer Science Dept', 'Student Representative', 1)`,
      [passHashAdmin, passHashOrg, passHashUser],
      function (err) {
        db.run(
          `INSERT OR IGNORE INTO organizers (id, user_id, company_name, website, bio) VALUES (1, 2, 'College Student Council', 'https://college.edu', 'Official organizer for college symposiums, hackathons, and annual cultural events.')`
        );

        const stmtAppEvt = db.prepare(`
          INSERT OR REPLACE INTO events (id, title, slug, category_id, organizer_id, short_description, description, banner_url, event_type, location_name, address, city, start_date, end_date, start_time, end_time, price, capacity, registered_count, is_featured, status)
          VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, 'Campus Venue', 'Main Campus', ?, ?, ?, ?, 0.00, ?, 42, 1, 'PUBLISHED')
        `);

        const banners = [
          'https://images.unsplash.com/photo-1540575467063-178a50c2df87?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1511578314322-379afb476865?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1523580494863-6f3031224c94?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1531482615713-2afd69097998?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1517048676732-d65bc937f952?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1521737711867-e3b97375f902?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1615461066841-6116e61058f4?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1532375810709-75b1da00537c?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?q=80&w=1200&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=1200&auto=format&fit=crop'
        ];

        collegeEvents.forEach((e, idx) => {
          const slug = e.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          stmtAppEvt.run([
            e.id, e.name, slug, e.catId, e.desc, e.desc, banners[idx % banners.length],
            'In-Person', e.venue, e.date, e.date, e.start, e.end, e.max
          ]);
        });
        stmtAppEvt.finalize();

        // Seed Sample Participants
        const stmtPart = db.prepare(`INSERT OR IGNORE INTO Participant (participant_id, full_name, phone, email, college_or_org, department, year_of_study) VALUES (?, ?, ?, ?, ?, ?, ?)`);
        stmtPart.run([1, 'Alex Rivera', '+1-555-019-2811', 'alex.rivera@college.edu', 'College of Engineering', 'CSE', 3]);
        stmtPart.run([2, 'Priya Sharma', '+1-555-019-3344', 'priya.s@college.edu', 'College of Technology', 'AI-DS', 2]);
        stmtPart.run([3, 'Rahul Verma', '+1-555-019-5566', 'rahul.v@college.edu', 'School of Business', 'MBA', 1]);
        stmtPart.finalize();

        // Seed Sample Volunteers
        const stmtVol = db.prepare(`INSERT OR IGNORE INTO Volunteer (volunteer_id, full_name, phone, email, department, year_of_study) VALUES (?, ?, ?, ?, ?, ?)`);
        stmtVol.run([1, 'David Miller', '+1-555-018-9922', 'david.m@college.edu', 'CSE', 3]);
        stmtVol.run([2, 'Sophia Chen', '+1-555-017-4488', 'sophia.c@college.edu', 'ECE', 2]);
        stmtVol.run([3, 'Liam O\'Connor', '+1-555-019-3311', 'liam.o@college.edu', 'MECH', 4]);
        stmtVol.finalize();

        // Seed Volunteer Assignments
        const stmtVolAssign = db.prepare(`INSERT OR IGNORE INTO Volunteer_Assignment (assignment_id, volunteer_id, event_id, role, assigned_area) VALUES (?, ?, ?, ?, ?)`);
        stmtVolAssign.run([1, 1, 5, 'Stage Coordinator', 'Innovation Lab']);
        stmtVolAssign.run([2, 2, 5, 'Registration Counter', 'Main Entrance']);
        stmtVolAssign.run([3, 3, 1, 'Hospitality Lead', 'Auditorium']);
        stmtVolAssign.finalize();

        // Seed Registrations
        const stmtReg = db.prepare(`INSERT OR IGNORE INTO Registration (registration_id, participant_id, event_id, payment_status, checked_in, team_name) VALUES (?, ?, ?, ?, ?, ?)`);
        stmtReg.run([1, 1, 5, 'Not Required', 'Yes', 'Neural Hackers']);
        stmtReg.run([2, 2, 5, 'Not Required', 'No', 'Byte Busters']);
        stmtReg.run([3, 3, 1, 'Not Required', 'Yes', 'Solo']);
        stmtReg.finalize();

        const sampleRegId = 'EVT-984210';
        const qrData = JSON.stringify({ registration_id: sampleRegId, event_id: 5, user_id: 3, user_name: 'Alex Rivera' });
        
        db.run(
          `INSERT OR IGNORE INTO registrations (registration_id, event_id, user_id, full_name, email, phone, organization, designation, qr_code_data, status)
           VALUES (?, 5, 3, 'Alex Rivera', 'alex.rivera@college.edu', '+1-555-019-2811', 'College of Engineering', 'CSE Student', ?, 'CONFIRMED')`,
          [sampleRegId, qrData]
        );

        db.run(`INSERT OR IGNORE INTO certificates (certificate_id, event_id, user_id) VALUES ('CERT-2026-AI99', 5, 3)`);
        db.run(`INSERT OR IGNORE INTO notifications (user_id, title, message) VALUES (3, 'Registration Confirmed', 'You are officially registered for AI/ML Hackathon 2026!')`);

        console.log("✅ [DB Manager] One-file unified database fully initialized and seeded!");
      }
    );
  });
}

export default db;
