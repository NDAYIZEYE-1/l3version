require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Database configuration
const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'teacher_attendance_db'
};

// Create database and tables
async function initializeDatabase() {
    let connection;
    try {
        // Connect without database to create it
        connection = await mysql.createConnection({
            host: dbConfig.host,
            user: dbConfig.user,
            password: dbConfig.password
        });

        // Create database
        await connection.query(`CREATE DATABASE IF NOT EXISTS ${dbConfig.database}`);
        console.log(`✅ Database "${dbConfig.database}" created or already exists`);

        // Use database
        await connection.query(`USE ${dbConfig.database}`);
        console.log(`✅ Using database "${dbConfig.database}"`);

        // Create users table
        await connection.query(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL,
                role ENUM('ADMIN', 'TEACHER', 'STUDENT') NOT NULL,
                password VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Users table created or already exists');

        // Ensure a UNIQUE index exists on email for older installs
        // Still attempt to ensure unique index
        try {
            await connection.query(`
                CREATE UNIQUE INDEX idx_email ON users(email)
            `);
            console.log('✅ Unique index on email created');
        } catch (indexError) {
            // Index may already exist, which is fine
            if (indexError.code === '1061' || indexError.code === '1062') {
                console.log('✅ Unique index on email already exists');
            } else {
                console.log('⚠️ Note: Unique index check completed');
            }
        }

        // Create attendance table
        await connection.query(`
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
        `);
        console.log('✅ Attendance table created or already exists');

        console.log('\n🚀 Database initialization completed successfully!\n');
        
    } catch (error) {
        console.error('❌ Database initialization error:', error.message);
        process.exit(1);
    } finally {
        if (connection) await connection.end();
    }
}

// Database pool for application use
const pool = mysql.createPool({
    host: dbConfig.host,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Authentication middleware
const authenticate = (req, res, next) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
        return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallbacksecret');
        req.user = decoded;
        next();
    } catch (error) {
        res.status(400).json({ message: 'Invalid token' });
    }
};

// Role authorization middleware
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
        }
        next();
    };
};

// Routes

// Signup route
app.post('/api/auth/signup', async (req, res) => {
    try {
        const { username, email, role, password, confirmPassword } = req.body;

        // Validation
        if (!username || !email || !role || !password || !confirmPassword) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({ message: 'Passwords do not match' });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters long' });
        }

        const validRoles = ['ADMIN', 'TEACHER', 'STUDENT'];
        if (!validRoles.includes(role.toUpperCase())) {
            return res.status(400).json({ message: 'Invalid role. Must be ADMIN, TEACHER, or STUDENT' });
        }

        // Check if email already exists
        const [existingUsers] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
        if (existingUsers.length > 0) {
            return res.status(400).json({ message: 'Email already registered' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Insert user
        const [result] = await pool.query(
            'INSERT INTO users (username, email, role, password) VALUES (?, ?, ?, ?)',
            [username, email, role.toUpperCase(), hashedPassword]
        );

        res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: result.insertId,
                username,
                email,
                role: role.toUpperCase()
            }
        });

    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ message: 'Server error during registration' });
    }
});

// Login route
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, role, password } = req.body;

        // Validation
        if (!email || !role || !password) {
            return res.status(400).json({ message: 'Email, role, and password are required' });
        }

        // Find user by email and role
        const [users] = await pool.query(
            'SELECT * FROM users WHERE email = ? AND role = ?',
            [email, role.toUpperCase()]
        );

        if (users.length === 0) {
            return res.status(400).json({ message: 'Invalid credentials or role' });
        }

        const user = users[0];

        // Verify password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // Generate JWT token
        const token = jwt.sign(
            { 
                id: user.id, 
                username: user.username, 
                email: user.email, 
                role: user.role 
            },
            process.env.JWT_SECRET || 'fallbacksecret',
            { expiresIn: '24h' }
        );

        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error during login' });
    }
});

// Get current user profile
app.get('/api/auth/profile', authenticate, async (req, res) => {
    try {
        const [users] = await pool.query(
            'SELECT id, username, email, role, created_at FROM users WHERE id = ?',
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json({ user: users[0] });
    } catch (error) {
        console.error('Profile error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Get all users (ADMIN only)
app.get('/api/users', authenticate, authorize('ADMIN'), async (req, res) => {
    try {
        const [users] = await pool.query(
            'SELECT id, username, email, role, created_at FROM users ORDER BY created_at DESC'
        );
        res.json({ users });
    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Delete user (ADMIN only)
app.delete('/api/users/:id', authenticate, authorize('ADMIN'), async (req, res) => {
    try {
        const userId = req.params.id;
        
        // Prevent deleting yourself
        if (parseInt(userId) === req.user.id) {
            return res.status(400).json({ message: 'Cannot delete your own account' });
        }

        await pool.query('DELETE FROM users WHERE id = ?', [userId]);
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Attendance routes

// Mark attendance (TEACHER only - for themselves)
app.post('/api/attendance', authenticate, authorize('TEACHER'), async (req, res) => {
    try {
        const { date, status, notes } = req.body;
        const teacherId = req.user.id;

        if (!date || !status) {
            return res.status(400).json({ message: 'Date and status are required' });
        }

        const validStatuses = ['PRESENT', 'ABSENT', 'LEAVE'];
        if (!validStatuses.includes(status.toUpperCase())) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        // Insert or update attendance
        await pool.query(`
            INSERT INTO attendance (teacher_id, date, status, notes) 
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE 
            status = VALUES(status), 
            notes = VALUES(notes)
        `, [teacherId, date, status.toUpperCase(), notes || '']);

        res.json({ message: 'Attendance marked successfully' });
    } catch (error) {
        console.error('Attendance error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Get my attendance (TEACHER only)
app.get('/api/attendance/my', authenticate, authorize('TEACHER'), async (req, res) => {
    try {
        const [attendance] = await pool.query(`
            SELECT * FROM attendance 
            WHERE teacher_id = ? 
            ORDER BY date DESC
        `, [req.user.id]);

        res.json({ attendance });
    } catch (error) {
        console.error('Get attendance error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Get all attendance records (ADMIN and STUDENT)
app.get('/api/attendance/all', authenticate, authorize('ADMIN', 'STUDENT'), async (req, res) => {
    try {
        const [attendance] = await pool.query(`
            SELECT a.*, u.username, u.email 
            FROM attendance a
            JOIN users u ON a.teacher_id = u.id
            ORDER BY a.date DESC
        `);

        res.json({ attendance });
    } catch (error) {
        console.error('Get all attendance error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Get attendance statistics (ADMIN only)
app.get('/api/attendance/stats', authenticate, authorize('ADMIN'), async (req, res) => {
    try {
        const [stats] = await pool.query(`
            SELECT 
                status,
                COUNT(*) as count
            FROM attendance
            GROUP BY status
        `);

        const [totalTeachers] = await pool.query(`
            SELECT COUNT(*) as total FROM users WHERE role = 'TEACHER'
        `);

        const [todayAttendance] = await pool.query(`
            SELECT COUNT(*) as count 
            FROM attendance 
            WHERE date = CURDATE()
        `);

        res.json({
            statusStats: stats,
            totalTeachers: totalTeachers[0].total,
            todayAttendance: todayAttendance[0].count
        });
    } catch (error) {
        console.error('Get stats error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Serve frontend pages
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/signup', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'signup.html'));
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ message: 'Something went wrong!' });
});

// Start server
async function startServer() {
    await initializeDatabase();
    
    app.listen(PORT, () => {
        console.log(`✅ Server running on http://localhost:${PORT}`);
        console.log(`📁 Frontend: http://localhost:${PORT}`);
        console.log('');
    });
}

startServer();
