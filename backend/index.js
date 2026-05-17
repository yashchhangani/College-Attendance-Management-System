const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const dotenv = require("dotenv");

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const db = mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "attendance_db",
});

db.connect((err) => {
  if (err) throw err;
  console.log("Database connected successfully!");
});

app.post("/users/login", (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password || !role) {
    return res.status(400).json({ success: false, message: "Missing fields" });
  }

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

    if (results.length === 0) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    res.json({ success: true, user: results[0] });
  });
});
app.get("/api/students", (req, res) => {
  const sql = "SELECT id, name, roll_number, class_id FROM students";
  db.query(sql, (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

app.get("/students/class/:class_id", (req, res) => {
  const { class_id } = req.params;
  const sql = "SELECT id, name, roll_number FROM students WHERE class_id = ?";
  db.query(sql, [class_id], (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results);
  });
});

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

app.get("/api/overview", (req, res) => {
  const sql = `
    SELECT
      (SELECT COUNT(*) FROM students) AS totalStudents,
      (SELECT COUNT(*) FROM teachers) AS totalTeachers,
      (SELECT COUNT(*) FROM subjects) AS totalSubjects,
      (SELECT COUNT(*) FROM attendance) AS totalAttendanceRecords
  `;

  db.query(sql, (err, results) => {
    if (err) {
      console.error("Overview query error:", err);
      return res.status(500).json({ message: "Database error" });
    }

    res.json(results[0]);
  });
});

app.post("/api/ai/student-insights", async (req, res) => {
  const { studentName, subjectName, teacherName, attendanceRecords } = req.body;
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";

  if (!studentName || !subjectName || !Array.isArray(attendanceRecords)) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  const presentCount = attendanceRecords.filter((row) => row.status === "Present").length;
  const absentCount = attendanceRecords.filter((row) => row.status === "Absent").length;
  const totalCount = attendanceRecords.length;
  const percentage = totalCount ? ((presentCount / totalCount) * 100).toFixed(1) : "0.0";

  const buildFallbackInsights = () => {
    const tips = [];
    const pct = Number(percentage);

    if (totalCount === 0) {
      tips.push(`No attendance is recorded yet for ${subjectName}; ask your teacher to mark upcoming classes.`);
      tips.push("Attend the next few classes consistently to establish a strong baseline.");
      tips.push("Track this subject weekly so gaps are caught early.");
      return tips;
    }

    if (pct >= 85) {
      tips.push(`Excellent consistency in ${subjectName}; maintain this rhythm to stay above 85%.`);
    } else if (pct >= 75) {
      tips.push(`You are close to strong performance in ${subjectName}; regular attendance can push you above 85%.`);
    } else {
      tips.push(`Your ${subjectName} attendance is below 75%; prioritize upcoming classes to recover quickly.`);
    }

    if (absentCount > 0) {
      tips.push(`You missed ${absentCount} classes in ${subjectName}; avoid back-to-back absences this month.`);
    } else {
      tips.push(`No absences recorded in ${subjectName}; keep this streak going.`);
    }

    tips.push(`Current subject attendance is ${percentage}% (${presentCount}/${totalCount} classes present).`);
    return tips.slice(0, 3);
  };

  if (!apiKey) {
    return res.status(200).json({
      insights: buildFallbackInsights(),
      source: "fallback",
    });
  }
  const recentRecords = attendanceRecords.slice(-10).map((row) => ({
    date: row.date,
    status: row.status,
  }));

  const prompt = `
You are an academic attendance coach.
Write exactly 3 short bullet insights for the student below.
Each insight must be practical, positive, and specific.
No markdown headings. Keep each bullet under 22 words.

Student: ${studentName}
Subject: ${subjectName}
Teacher: ${teacherName || "Not assigned"}
Total classes: ${totalCount}
Present classes: ${presentCount}
Absent classes: ${absentCount}
Attendance percentage: ${percentage}%
Recent attendance: ${JSON.stringify(recentRecords)}
`;

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: prompt,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", errorText);
      return res.status(200).json({ insights: buildFallbackInsights(), source: "fallback" });
    }

    const data = await response.json();
    const outputText = (data.output_text || "").trim();
    const insights = outputText
      .split("\n")
      .map((line) => line.replace(/^[-*]\s*/, "").trim())
      .filter(Boolean)
      .slice(0, 3);

    if (insights.length === 0) {
      return res.status(200).json({
        insights: buildFallbackInsights(),
        source: "fallback",
      });
    }

    return res.json({ insights, source: "openai" });
  } catch (error) {
    console.error("AI insights error:", error.message);
    return res.status(200).json({ insights: buildFallbackInsights(), source: "fallback" });
  }
});

app.post("/api/ai/teacher-insights", async (req, res) => {
  const { className, subjectName, students } = req.body;
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";

  if (!className || !subjectName || !Array.isArray(students)) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  const buildFallbackInsights = () => {
    if (students.length === 0) {
      return [
        "No student attendance data is available yet for this subject.",
        "Record attendance for upcoming classes to generate stronger recommendations.",
        "Focus first on consistent daily marking to unlock trend insights.",
      ];
    }

    const sortedByRisk = [...students].sort((a, b) => a.percentage - b.percentage);
    const topRisk = sortedByRisk.slice(0, 3);
    const classAverage =
      students.reduce((sum, s) => sum + s.percentage, 0) / (students.length || 1);

    return [
      `Class average for ${subjectName} is ${classAverage.toFixed(1)}%; prioritize intervention below 75%.`,
      topRisk[0]
        ? `Highest-risk student: ${topRisk[0].name} at ${topRisk[0].percentage.toFixed(1)}% attendance.`
        : "No high-risk students detected yet.",
      "Plan a short follow-up with low-attendance students and monitor progress after the next two classes.",
    ];
  };

  if (!apiKey) {
    return res.status(200).json({ insights: buildFallbackInsights(), source: "fallback" });
  }

  const prompt = `
You are an assistant for a class teacher.
Generate exactly 3 short bullet insights.
Each bullet must be practical and action-oriented for attendance improvement.
No headings. Keep each bullet under 24 words.

Class: ${className}
Subject: ${subjectName}
Student attendance summary: ${JSON.stringify(students)}
`;

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: prompt,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Teacher OpenAI API error:", errorText);
      return res.status(200).json({ insights: buildFallbackInsights(), source: "fallback" });
    }

    const data = await response.json();
    const outputText = (data.output_text || "").trim();
    const insights = outputText
      .split("\n")
      .map((line) => line.replace(/^[-*]\s*/, "").trim())
      .filter(Boolean)
      .slice(0, 3);

    if (insights.length === 0) {
      return res.status(200).json({ insights: buildFallbackInsights(), source: "fallback" });
    }

    return res.json({ insights, source: "openai" });
  } catch (error) {
    console.error("Teacher AI insights error:", error.message);
    return res.status(200).json({ insights: buildFallbackInsights(), source: "fallback" });
  }
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
