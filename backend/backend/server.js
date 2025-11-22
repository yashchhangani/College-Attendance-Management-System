// backend/server.js
const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// ✅ Connect to MySQL
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "Yash@0805",  // use your MySQL password
  database: "attendance_db",
});

db.connect((err) => {
  if (err) {
    console.error("Database connection failed:", err);
  } else {
    console.log("Database connected successfully!");
  }
});

// ✅ Login route (works for both students and teachers)
app.post("/users/login", (req, res) => {
  const { username, password } = req.body;

  // Check in students table first
  const studentSql = "SELECT 'student' AS role, * FROM students WHERE name = ? AND password = ?";
  db.query(studentSql, [username, password], (err, studentResults) => {
    if (err) return res.status(500).send({ success: false, message: "Database error", error: err });

    if (studentResults.length > 0) {
      return res.json({ success: true, user: studentResults[0] });
    }

    // If not found in students, check teachers table
    const teacherSql = "SELECT 'teacher' AS role, * FROM teachers WHERE name = ? AND password = ?";
    db.query(teacherSql, [username, password], (err2, teacherResults) => {
      if (err2) return res.status(500).send({ success: false, message: "Database error", error: err2 });

      if (teacherResults.length > 0) {
        return res.json({ success: true, user: teacherResults[0] });
      }

      // Not found in either
      res.status(401).json({ success: false, message: "Invalid credentials" });
    });
  });
});

// ✅ Start server
app.listen(5000, () => {
  console.log("Server running on port 5000");
});
