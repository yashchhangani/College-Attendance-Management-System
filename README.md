# College Attendance Management System

A full-stack attendance platform built with React, Express, and MySQL for student tracking, teacher workflows, and admin oversight.

## Why this project stands out

- Multi-role product flow with separate student, teacher, and admin experiences
- Live attendance recording backed by MySQL and Express APIs
- Recruiter-friendly UI refresh with a stronger dashboard and product presentation
- Cleaner backend setup using environment-based database configuration

## Tech stack

- Frontend: React, React Router, Axios, custom CSS
- Backend: Node.js, Express, MySQL2, dotenv
- Database: MySQL

## Core experiences

- Student dashboard for subject-wise attendance visibility
- Teacher dashboard for attendance entry and updates
- Admin dashboard for platform-level metrics and project storytelling

## Local setup

### Backend

```bash
cd backend
npm install
copy .env.example .env
npm start
```

Update `.env` with your MySQL credentials before running the server.

### Frontend

```bash
cd frontend
npm install
npm start
```

Optional:

```bash
set REACT_APP_API_URL=http://localhost:5000
```

## Demo notes

- Students can sign in with their name or roll number
- Teachers and admins sign in with their configured usernames
- The admin dashboard uses live aggregate data from the backend
