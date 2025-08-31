// index.js
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

// ------------------- Database connection -------------------
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',           // your MySQL username
  password: 'your_root_password', // your MySQL password
  database: 'attendance_db'
});

db.connect(err => {
  if (err) throw err;
  console.log('Database connected successfully!');
});

// ------------------- Routes -------------------

// Login
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  db.query(
    'SELECT * FROM users WHERE username = ? AND password = ?',
    [username, password],
    (err, results) => {
      if (err) return res.status(500).json({ error: err });
      if (results.length === 0) return res.status(401).json({ message: 'Invalid credentials' });
      res.json({ user: results[0] });
    }
  );
});

// Get all classes (admin) or teacher-specific classes
app.get('/classes', (req, res) => {
  const { teacher_id } = req.query;
  let query = 'SELECT * FROM classes';
  let params = [];

  if (teacher_id) {
    query += ' WHERE teacher_id = ?';
    params.push(teacher_id);
  }

  db.query(query, params, (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

// Get students (optionally by class)
app.get('/students', (req, res) => {
  const { class_id } = req.query;
  let query = 'SELECT * FROM students';
  let params = [];

  if (class_id) {
    query += ' WHERE class_id = ?';
    params.push(class_id);
  }

  db.query(query, params, (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

// Get all attendance with student names
app.get('/attendance', (req, res) => {
  const query = `
    SELECT a.id, a.date, a.status, s.name AS student_name
    FROM attendance a
    LEFT JOIN students s ON a.student_id = s.id
  `;
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

// Mark attendance
app.post('/attendance', (req, res) => {
  const { student_id, date, status } = req.body;

  db.query(
    'SELECT * FROM attendance WHERE student_id = ? AND date = ?',
    [student_id, date],
    (err, results) => {
      if (err) return res.status(500).json({ error: err });

      if (results.length > 0) {
        db.query(
          'UPDATE attendance SET status = ? WHERE student_id = ? AND date = ?',
          [status, student_id, date],
          (err2) => {
            if (err2) return res.status(500).json({ error: err2 });
            res.json({ message: 'Attendance updated successfully!' });
          }
        );
      } else {
        db.query(
          'INSERT INTO attendance (student_id, date, status) VALUES (?, ?, ?)',
          [student_id, date, status],
          (err2) => {
            if (err2) return res.status(500).json({ error: err2 });
            res.json({ message: 'Attendance marked successfully!' });
          }
        );
      }
    }
  );
});

// ------------------- Start server -------------------
const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
