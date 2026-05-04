// Dashboard functionality

// Check if logged in
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || '{}');

if (!token) {
    window.location.href = '/login';
}

// Display user info
document.getElementById('username').textContent = user.username || 'User';
document.getElementById('userRole').textContent = user.role || 'Unknown';
document.getElementById('userRole').className = `role-badge ${user.role}`;
document.getElementById('userDisplay').textContent = `Hello, ${user.username}!`;

// Show appropriate dashboard based on role
if (user.role === 'ADMIN') {
    document.getElementById('adminDashboard').style.display = 'block';
    loadAdminData();
} else if (user.role === 'TEACHER') {
    document.getElementById('teacherDashboard').style.display = 'block';
    loadTeacherData();
} else if (user.role === 'STUDENT') {
    document.getElementById('studentDashboard').style.display = 'block';
    loadStudentData();
}

// Load Admin Data
async function loadAdminData() {
    try {
        // Load users
        const usersResponse = await fetch('/api/users', {
            headers: getAuthHeaders()
        });
        const usersData = await usersResponse.json();
        
        if (usersResponse.ok) {
            displayUsers(usersData.users);
        }

        // Load all attendance
        const attendanceResponse = await fetch('/api/attendance/all', {
            headers: getAuthHeaders()
        });
        const attendanceData = await attendanceResponse.json();
        
        if (attendanceResponse.ok) {
            displayAllAttendance(attendanceData.attendance);
        }

        // Load stats
        const statsResponse = await fetch('/api/attendance/stats', {
            headers: getAuthHeaders()
        });
        const statsData = await statsResponse.json();
        
        if (statsResponse.ok) {
            document.getElementById('totalTeachers').textContent = statsData.totalTeachers;
            document.getElementById('todayAttendance').textContent = statsData.todayAttendance;
            
            const presentStat = statsData.statusStats.find(s => s.status === 'PRESENT');
            const absentStat = statsData.statusStats.find(s => s.status === 'ABSENT');
            
            document.getElementById('presentCount').textContent = presentStat ? presentStat.count : 0;
            document.getElementById('absentCount').textContent = absentStat ? absentStat.count : 0;
        }

    } catch (error) {
        console.error('Error loading admin data:', error);
    }
}

// Load Teacher Data
async function loadTeacherData() {
    try {
        // Set today's date as default
        document.getElementById('attendanceDate').valueAsDate = new Date();
        
        // Load my attendance
        const response = await fetch('/api/attendance/my', {
            headers: getAuthHeaders()
        });
        const data = await response.json();
        
        if (response.ok) {
            displayMyAttendance(data.attendance);
        }

    } catch (error) {
        console.error('Error loading teacher data:', error);
    }
}

// Load Student Data
async function loadStudentData() {
    try {
        const response = await fetch('/api/attendance/all', {
            headers: getAuthHeaders()
        });
        const data = await response.json();
        
        if (response.ok) {
            displayStudentAttendance(data.attendance);
        }

    } catch (error) {
        console.error('Error loading student data:', error);
    }
}

// Display Users Table
function displayUsers(users) {
    const tbody = document.getElementById('usersTableBody');
    tbody.innerHTML = users.map(user => `
        <tr>
            <td>${user.id}</td>
            <td>${user.username}</td>
            <td>${user.email}</td>
            <td><span class="role-badge ${user.role}">${user.role}</span></td>
            <td>${new Date(user.created_at).toLocaleDateString()}</td>
            <td>
                ${user.id !== JSON.parse(localStorage.getItem('user')).id ? 
                    `<button class="btn btn-danger" onclick="deleteUser(${user.id})">Delete</button>` : 
                    '<span>Current User</span>'
                }
            </td>
        </tr>
    `).join('');
}

// Display All Attendance (Admin)
function displayAllAttendance(attendance) {
    const tbody = document.getElementById('allAttendanceBody');
    tbody.innerHTML = attendance.map(record => `
        <tr>
            <td>${record.id}</td>
            <td>${record.username}</td>
            <td>${new Date(record.date).toLocaleDateString()}</td>
            <td><span class="role-badge ${record.status}">${record.status}</span></td>
            <td>${record.notes || '-'}</td>
        </tr>
    `).join('');
}

// Display My Attendance (Teacher)
function displayMyAttendance(attendance) {
    const tbody = document.getElementById('myAttendanceBody');
    tbody.innerHTML = attendance.map(record => `
        <tr>
            <td>${new Date(record.date).toLocaleDateString()}</td>
            <td><span class="role-badge ${record.status}">${record.status}</span></td>
            <td>${record.notes || '-'}</td>
        </tr>
    `).join('');
}

// Display Student Attendance
function displayStudentAttendance(attendance) {
    const tbody = document.getElementById('studentAttendanceBody');
    tbody.innerHTML = attendance.map(record => `
        <tr>
            <td>${record.username}</td>
            <td>${new Date(record.date).toLocaleDateString()}</td>
            <td><span class="role-badge ${record.status}">${record.status}</span></td>
            <td>${record.notes || '-'}</td>
        </tr>
    `).join('');
}

// Mark Attendance (Teacher)
document.getElementById('attendanceForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const date = document.getElementById('attendanceDate').value;
    const status = document.getElementById('attendanceStatus').value;
    const notes = document.getElementById('attendanceNotes').value;
    
    try {
        const response = await fetch('/api/attendance', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ date, status, notes })
        });
        
        const data = await response.json();
        const messageDiv = document.getElementById('attendanceMessage');
        
        if (response.ok) {
            messageDiv.className = 'message success';
            messageDiv.textContent = 'Attendance marked successfully!';
            loadTeacherData(); // Refresh data
        } else {
            messageDiv.className = 'message error';
            messageDiv.textContent = data.message || 'Failed to mark attendance';
        }
    } catch (error) {
        console.error('Error marking attendance:', error);
    }
});

// Delete User (Admin)
async function deleteUser(userId) {
    if (!confirm('Are you sure you want to delete this user?')) return;
    
    try {
        const response = await fetch(`/api/users/${userId}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            loadAdminData(); // Refresh data
        } else {
            const data = await response.json();
            alert(data.message || 'Failed to delete user');
        }
    } catch (error) {
        console.error('Error deleting user:', error);
    }
}

// Logout function
function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
}

// Get auth headers
function getAuthHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
    };
}
