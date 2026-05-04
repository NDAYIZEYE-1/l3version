# 🎯 CODEX PROMPT: RBAC Teachers Attendance Management System

## 📋 Project Overview

Create a **Role-Based Access Control (RBAC) Teachers Attendance Management System** with three roles: **ADMIN**, **TEACHER**, and **STUDENT**.

---

## 🏗️ Technology Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | HTML, CSS, JavaScript (Vanilla) |
| **Backend** | Node.js + Express.js |
| **Database** | MySQL |
| **Authentication** | JWT (JSON Web Tokens) |
| **Password Hashing** | bcryptjs |

---

## 📁 Required File Structure

```
teacher-attendance-rbac/
├── server.js              # Main server file
├── package.json           # Dependencies
├── .env                   # Environment variables
├── public/
│   ├── index.html         # Landing page
│   ├── login.html         # Login form
│   ├── signup.html        # Registration form
│   ├── dashboard.html     # Role-based dashboard
│   ├── css/
│   │   └── style.css      # All styles
│   └── js/
│       ├── auth.js        # Auth utilities
│       ├── login.js       # Login functionality
│       ├── signup.js      # Signup functionality
│       └── dashboard.js   # Dashboard functionality
└── CODEX_PROMPT.md        # This prompt file
```

---

## 🔧 SERVER.JS REQUIREMENTS

### Critical: Database Setup Comments
The `server.js` MUST include these exact comment sections in order:

```javascript
// Create database
// Use database  
// Create users table
// ensure a UNIQUE index exists on email for older installs
// still attempt to ensure unique index
```

### Database Schema

#### 1. Users Table
```sql
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    role ENUM('ADMIN', 'TEACHER', 'STUDENT') NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
)
```

#### 2. Attendance Table
```sql
CREATE TABLE IF NOT EXISTS attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT NOT NULL,
    date DATE NOT NULL,
    status ENUM('PRESENT', 'ABSENT', 'LEAVE') NOT NULL DEFAULT 'PRESENT',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_teacher_date (teacher_id, date)
)
```

---

## 🎨 FRONTEND REQUIREMENTS

### 1. Landing Page (`index.html`)
- Welcome message explaining the system
- Features section showing 3 roles
- Call-to-action buttons linking to Sign Up and Login

### 2. Login Page (`login.html`)
**MUST have exactly 3 input fields:**
1. **Email** (`type="email"`)
2. **Role** (`select` dropdown: ADMIN, TEACHER, STUDENT)
3. **Password** (`type="password"`)

### 3. Sign Up Page (`signup.html`)
**MUST have exactly 5 input fields:**
1. **Username** (`type="text"`)
2. **Email** (`type="email"`)
3. **Role** (`select` dropdown: ADMIN, TEACHER, STUDENT)
4. **Password** (`type="password"`)
5. **Confirm Password** (`type="password"`)

**Validation Rules:**
- All fields are required
- Password must be at least 6 characters
- Password and Confirm Password must match
- Email must be unique

### 4. Dashboard Page (`dashboard.html`)
**Dynamic based on role:**

| Role | Dashboard Features |
|------|-------------------|
| **ADMIN** | View all users, delete users, view all attendance records, statistics cards (total teachers, today's attendance, present/absent counts) |
| **TEACHER** | Mark own attendance (date, status, notes), view personal attendance history |
| **STUDENT** | View all teacher attendance records (read-only) |

**Common Dashboard Feature:**
- Display logged-in user's **username** prominently
- Display user's **role** with color-coded badge
- Logout button

---

## 🔐 AUTHENTICATION & AUTHORIZATION

### Sign Up Flow
1. User fills signup form
2. Backend validates all fields
3. Check if email already exists
4. Hash password with bcrypt (salt: 10 rounds)
5. Store user in database
6. Return success message

### Login Flow
1. User enters email, selects role, enters password
2. Backend validates credentials
3. Verify email + role combination exists
4. Compare password with bcrypt
5. Generate JWT token (expires in 24h)
6. Return token + user data
7. Frontend stores token in localStorage
8. Redirect to dashboard

### Middleware Requirements
```javascript
// Authentication Middleware
// - Extract JWT from Authorization header
// - Verify token validity
// - Attach user data to request

// Authorization Middleware
// - Accept allowed roles as parameters
// - Check if req.user.role is in allowed roles
// - Return 403 if not authorized
```

---

## 📡 API ENDPOINTS

### Authentication
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/auth/signup` | Register new user | No |
| POST | `/api/auth/login` | Login user | No |
| GET | `/api/auth/profile` | Get current user profile | Yes |

### Users (ADMIN only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users` | Get all users |
| DELETE | `/api/users/:id` | Delete user (cannot delete self) |

### Attendance
| Method | Endpoint | Description | Role Access |
|--------|----------|-------------|-------------|
| POST | `/api/attendance` | Mark attendance | TEACHER only |
| GET | `/api/attendance/my` | Get my attendance | TEACHER only |
| GET | `/api/attendance/all` | Get all attendance | ADMIN, STUDENT |
| GET | `/api/attendance/stats` | Get statistics | ADMIN only |

---

## 🎭 ROLE PERMISSIONS

```
┌─────────┬──────────────────────────────────────────────┐
│  ROLE   │              PERMISSIONS                      │
├─────────┼──────────────────────────────────────────────┤
│  ADMIN  │ • Full system access                         │
│         │ • Manage all users (view, delete)            │
│         │ • View all attendance records                │
│         │ • View attendance statistics                 │
├─────────┼──────────────────────────────────────────────┤
│ TEACHER │ • Mark own daily attendance                  │
│         │ • View personal attendance history           │
│         │ • Cannot view other teachers' records        │
├─────────┼──────────────────────────────────────────────┤
│ STUDENT │ • View all teacher attendance records        │
│         │ • Read-only access                           │
│         │ • Cannot mark or modify attendance           │
└─────────┴──────────────────────────────────────────────┘
```

---

## 📦 PACKAGE.JSON DEPENDENCIES

```json
{
  "dependencies": {
    "express": "^4.18.2",
    "mysql2": "^3.6.0",
    "bcryptjs": "^2.4.3",
    "jsonwebtoken": "^9.0.2",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1"
  }
}
```

---

## ⚙️ ENVIRONMENT VARIABLES (`.env`)

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=teacher_attendance_db
JWT_SECRET=your_jwt_secret_key_here
```

---

## 🚀 SETUP INSTRUCTIONS

### Prerequisites
- Node.js installed
- MySQL installed (XAMPP recommended for beginners)
- VS Code with Codex extension

### Installation Steps

1. **Create project folder:**
   ```bash
   mkdir teacher-attendance-rbac
   cd teacher-attendance-rbac
   ```

2. **Initialize Node.js project:**
   ```bash
   npm init -y
   ```

3. **Install dependencies:**
   ```bash
   npm install express mysql2 bcryptjs jsonwebtoken cors dotenv
   ```

4. **Start MySQL** (via XAMPP or MySQL service)

5. **Run the server:**
   ```bash
   node server.js
   ```

6. **Open browser:** `http://localhost:3000`

---

## ✅ KEY FEATURES CHECKLIST

- [ ] Users must sign up before they can log in
- [ ] Login form has exactly 3 fields: Email, Role, Password
- [ ] Signup form has exactly 5 fields: Username, Email, Role, Password, Confirm Password
- [ ] Username displays on dashboard after login
- [ ] Role displays on dashboard with color-coded badge
- [ ] Three roles: ADMIN, TEACHER, STUDENT
- [ ] Role-based access control on all routes
- [ ] JWT token stored in localStorage
- [ ] Passwords hashed with bcrypt
- [ ] Unique email constraint enforced
- [ ] Attendance tracking for teachers
- [ ] Statistics view for admin
- [ ] Responsive design with CSS
- [ ] Error handling and user feedback messages

---

## 📝 CODE STYLE GUIDELINES

### Keep It Simple
- Use clear, descriptive variable names
- Add comments for complex logic
- Use async/await for database operations
- Handle errors with try-catch blocks
- Send appropriate HTTP status codes

### Example Error Handling
```javascript
try {
    // database operation
} catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: 'Server error' });
}
```

---

## 🎓 EXPLANATION NOTES FOR PRESENTATION

### What is RBAC?
**Role-Based Access Control** restricts system access based on user roles. Each role has specific permissions:

1. **ADMIN**: Super user with full access
2. **TEACHER**: Can only manage own attendance
3. **STUDENT**: Read-only viewing of teacher attendance

### Why JWT?
JSON Web Tokens provide **stateless authentication**:
- Server doesn't need to store session data
- Token contains user information
- Valid for 24 hours then expires
- Sent with every API request in Authorization header

### Database Relationships
- **One-to-Many**: One teacher can have many attendance records
- **Foreign Key**: `attendance.teacher_id` references `users.id`
- **Cascade Delete**: If user deleted, their attendance records are also deleted

---

## 🔥 IMPORTANT NOTES

1. **All users MUST sign up first** before they can log in
2. **Email must be unique** across all users
3. **Role is selected during both signup and login**
4. **Passwords are never stored in plain text** (always hashed)
5. **JWT token expires in 24 hours** for security
6. **Admin cannot delete their own account**
7. **Attendance records are unique per teacher per day**

---

**Happy Coding! 🚀**
