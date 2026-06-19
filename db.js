const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const dbPath = path.resolve(__dirname, process.env.DB_FILE || 'hospital_it.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to SQLite database:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
  }
});

// Promisified database helpers
const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
};

const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const all = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

// Initialize schema and seed data if empty
const initDb = async () => {
  try {
    // Create Users table
    await run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        department TEXT,
        password TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create Tickets table
    await run(`
      CREATE TABLE IF NOT EXISTS tickets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT CHECK(category IN ('Hardware', 'Software', 'Network', 'Access', 'Other')) DEFAULT 'Other',
        urgency TEXT CHECK(urgency IN ('Low', 'Medium', 'High', 'Critical')) DEFAULT 'Low',
        status TEXT CHECK(status IN ('Pending', 'In Progress', 'Resolved')) DEFAULT 'Pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    console.log('Database schema checked/created.');

    // Seed dummy user & tickets if no users exist
    const userCount = await get('SELECT COUNT(*) as count FROM users');
    if (userCount.count === 0) {
      console.log('Seeding initial database data...');
      
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('password123', salt);
      
      // Insert dummy user
      const userRes = await run(
        'INSERT INTO users (name, email, department, password) VALUES (?, ?, ?, ?)',
        ['Dr. John Doe', 'john.doe@hospital.com', 'cardiology', hashedPassword]
      );
      
      const userId = userRes.id;

      // Insert dummy tickets
      const tickets = [
        {
          title: 'Software License Request',
          description: 'Need access to the new PACS imaging viewer software license for cardiology analysis.',
          category: 'Software',
          urgency: 'Medium',
          status: 'Resolved'
        },
        {
          title: 'Network Connectivity Issue',
          description: 'Wi-Fi connectivity drops frequently in ward 3B when using the mobile workstation.',
          category: 'Network',
          urgency: 'High',
          status: 'In Progress'
        },
        {
          title: 'Hardware Upgrade Request',
          description: 'Requesting an external monitor for the cardiology reception desk to view multiple charts simultaneously.',
          category: 'Hardware',
          urgency: 'Low',
          status: 'Pending'
        }
      ];

      for (const t of tickets) {
        await run(
          'INSERT INTO tickets (user_id, title, description, category, urgency, status) VALUES (?, ?, ?, ?, ?, ?)',
          [userId, t.title, t.description, t.category, t.urgency, t.status]
        );
      }
      console.log('Database seeded successfully.');
    }
  } catch (error) {
    console.error('Error during database initialization:', error);
  }
};

module.exports = {
  db,
  run,
  get,
  all,
  initDb
};
