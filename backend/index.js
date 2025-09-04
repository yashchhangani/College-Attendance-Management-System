const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");

const app = express();
const PORT = 5000; // 👈 frontend should call http://localhost:5000

// Middleware
app.use(cors());
app.use(express.json());

// ✅ MySQL connection
const db = mysql.createConnection({
  host: "localhost",
  user: "root",             // 👈 change if you use another MySQL user
  password: "Yash@0805", // 👈 replace with your MySQL password
  database: "attendance_db" // 👈 replace with your DB name
});

// ✅ Connect to DB
db.connect((err) => {
  if (err) {
    console.error("❌ Database connection failed:", err);
    return;
  }
  console.log("✅ Database connected successfully!");
});

// ======================= ROUTES ======================= //

// Default test route
app.get("/", (req, res) => {
  res.send("Backend server is running...");
});

// 🔹 LOGIN route
app.post("/login", (req, res) => {
  const { username, password } = req.body;

  db.query(
    "SELECT * FROM users WHERE username = ? AND password = ?",
    [username, password],
    (err, results) => {
      if (err) {
        console.error("❌ Database error:", err);
        return res.status(500).json({ error: "Server error" });
      }

      if (results.length === 0) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const user = results[0];

      res.json({
        message: "Login successful",
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          student_id: user.student_id,
        },
      });
    }
  );
});

// ======================================================= //

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
