// backend/index.js
const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// MySQL connection
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "Yash@0805", // change if needed
  database: "attendance_db"
});

db.connect(err => {
  if (err) throw err;
  console.log("Database connected successfully!");
});

// --------------------
// LOGIN ROUTE
// --------------------
app.post("/users/login", (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password || !role)
    return res.status(400).json({ success: false, message: "Missing fields" });

  let query = "";
  let params = [];

  if (role === "student") {
    // Check both name and roll_number
    query = `
      SELECT id, name, roll_number, class_id, 'student' AS role
      FROM students
      WHERE (name = ? OR roll_number = ?) AND password = ?
      LIMIT 1
    `;
    params = [username, username, password];
  } else if (role === "teacher") {
    query = "SELECT id, name, 'teacher' AS role FROM teachers WHERE name = ? AND password = ? LIMIT 1";
    params = [username, password];
  } else if (role === "admin") {
    query = "SELECT id, username, 'admin' AS role FROM users WHERE username = ? AND password = ? AND role='admin' LIMIT 1";
    params = [username, password];
  } else {
    return res.status(400).json({ success: false, message: "Invalid role" });
  }

  db.query(query, params, (err, results) => {
    if (err) {
      console.error("DB error:", err);
      return res.status(500).json({ success: false, message: "Database error" });
    }

    if (results.length === 0)
      return res.status(401).json({ success: false, message: "Invalid credentials" });

    res.json({ success: true, user: results[0] });
  });
});

// --------------------
// STUDENT ENDPOINTS
// --------------------

// Get all students
app.get("/api/students", (req, res) => {
  const sql = "SELECT id, name, roll_number, class_id FROM students";
  db.query(sql, (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

// Get students by class_id
app.get("/students/class/:class_id", (req, res) => {
  const { class_id } = req.params;
  const sql = "SELECT id, name, roll_number FROM students WHERE class_id = ?";
  db.query(sql, [class_id], (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

// --------------------
// SUBJECT ENDPOINTS
// --------------------

// Get all subjects
app.get("/api/subjects", (req, res) => {
  const sql = `
    SELECT s.id AS subject_id, s.name AS subject_name, t.name AS teacher_name
    FROM subjects s
    LEFT JOIN subject_teacher st ON s.id = st.subject_id
    LEFT JOIN teachers t ON st.teacher_id = t.id
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

// Get subjects by class_id
app.get("/subjects/class/:class_id", (req, res) => {
  const { class_id } = req.params;
  const sql = `
    SELECT s.id AS subject_id, s.name AS subject_name, t.name AS teacher_name
    FROM subjects s
    LEFT JOIN subject_teacher st ON s.id = st.subject_id
    LEFT JOIN teachers t ON st.teacher_id = t.id
    WHERE s.class_id = ?
  `;
  db.query(sql, [class_id], (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

// --------------------
// ATTENDANCE ENDPOINTS
// --------------------

// Get attendance by student
app.get("/attendance", (req, res) => {
  const { student_id } = req.query;
  const sql = `
    SELECT a.id, a.student_id, a.subject_id, s.name AS subject_name, a.status, a.date
    FROM attendance a
    LEFT JOIN subjects s ON a.subject_id = s.id
    WHERE a.student_id = ?
  `;
  db.query(sql, [student_id], (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

// Mark attendance
app.post("/attendance", (req, res) => {
  const { student_id, subject_id, status, date } = req.body;

  if (!student_id || !subject_id || !status || !date) {
    return res.status(400).json({ success: false, message: "Missing fields" });
  }

  const checkSql = `SELECT * FROM attendance WHERE student_id = ? AND subject_id = ? AND date = ?`;
  db.query(checkSql, [student_id, subject_id, date], (err, results) => {
    if (err) return res.status(500).send(err);

    if (results.length > 0) {
      const updateSql = `UPDATE attendance SET status = ? WHERE student_id = ? AND subject_id = ? AND date = ?`;
      db.query(updateSql, [status, student_id, subject_id, date], (err2) => {
        if (err2) return res.status(500).send(err2);
        res.json({ message: "Attendance updated" });
      });
    } else {
      const insertSql = `INSERT INTO attendance (student_id, subject_id, status, date) VALUES (?, ?, ?, ?)`;
      db.query(insertSql, [student_id, subject_id, status, date], (err3) => {
        if (err3) return res.status(500).send(err3);
        res.json({ message: "Attendance recorded" });
      });
    }
  });
});

// --------------------
// START SERVER
// --------------------
const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
