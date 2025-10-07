const BACKEND_URL = 'https://molek-school-backend-production.up.railway.app';
// const BACKEND_URL = 'http://127.0.0.1:8000';
const TOKEN = localStorage.getItem('access_token');

if (!window.location.pathname.includes('login.html') && !TOKEN) {
    alert("Please log in first.");
    window.location.href = '/login.html';
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const styles = {
        success: 'bg-green-600 text-white',
        error: 'bg-red-600 text-white',
        warning: 'bg-yellow-600 text-black',
        info: 'bg-blue-600 text-white'
    };

    toast.className = `${styles[type]} px-4 py-3 rounded shadow mt-2 pointer-events-auto`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        if (toast.isConnected) {
            toast.style.opacity = '1';
            toast.style.transition = 'opacity 0.5s ease';
        }
    }, 10);

    setTimeout(() => {
        if (toast.isConnected) {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.3s';
            setTimeout(() => {
                if (toast.parentNode) container.removeChild(toast);
            }, 300);
        }
    }, 5000);
}

async function refreshToken() {
    try {
        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) throw new Error('No refresh token available');
        const res = await fetch(`${BACKEND_URL}/molek/token/refresh/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh: refreshToken })
        });
        if (!res.ok) {
            const errorData = await res.json();
            throw new Error(errorData.error || 'Token refresh failed');
        }
        const data = await res.json();
        localStorage.setItem('access_token', data.access);
        return data.access;
    } catch (err) {
        console.error("Token refresh error:", err);
        showToast("🔴 Session expired. Please log in again.", "error");
        clearAuth();
        return null;
    }
}

async function login(event) {
    event.preventDefault();
    const username = document.getElementById('username')?.value;
    const password = document.getElementById('password')?.value;

    if (!username || !password) {
        showToast("Please enter username and password.", "error");
        return;
    }

    try {
        const res = await fetch(`${BACKEND_URL}/molek/token/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        if (!res.ok) {
            const errorData = await res.json();
            throw new Error(errorData.error || 'Login failed');
        }
        const data = await res.json();
        localStorage.setItem('access_token', data.access);
        localStorage.setItem('refresh_token', data.refresh);
        localStorage.setItem('user', JSON.stringify(data.user));
        window.location.href = '/attendance.html';
    } catch (err) {
        showToast(`⚠️ Login failed: ${err.message}`, "error");
    }
}

async function loadClasses() {
    try {
        const cachedClasses = localStorage.getItem('teacher_classes');
        if (cachedClasses) {
            const classes = JSON.parse(cachedClasses);
            populateClassDropdown(classes);
            return classes;
        }

        let token = TOKEN;
        let res = await fetch(`${BACKEND_URL}/molek/attendance/classes/`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (res.status === 401) {
            token = await refreshToken();
            if (!token) throw new Error('Session expired');
            res = await fetch(`${BACKEND_URL}/molek/attendance/classes/`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
        }

        if (!res.ok) {
            const errorData = await res.json();
            throw new Error(errorData.error || `HTTP ${res.status}`);
        }

        const classes = await res.json();
        localStorage.setItem('teacher_classes', JSON.stringify(classes));
        populateClassDropdown(classes);
        return classes;
    } catch (err) {
        console.error("Failed to load classes:", err);
        showToast(`⚠️ Failed to load classes: ${err.message}`, "error");
        return [];
    }
}

function populateClassDropdown(classes) {
    const select = document.getElementById('class-select');
    if (!select) return;

    select.innerHTML = classes.length === 0
        ? '<option value="">No classes assigned</option>'
        : '<option value="">Select a class</option>';

    classes.forEach(cls => {
        const option = document.createElement('option');
        option.value = cls.name;
        option.textContent = `${cls.name} (${cls.session_year})`;
        select.appendChild(option);
    });
}

let currentClassId = '';
let currentDate = new Date().toISOString().split('T')[0];

async function loadStudents(className, date) {
    if (!className || !date) {
        document.getElementById('attendance-form')?.classList.add('hidden');
        document.getElementById('past-records')?.classList.add('hidden');
        return;
    }

    try {
        const cacheKey = `students_${className}_${date}`;
        const cachedStudents = localStorage.getItem(cacheKey);
        if (cachedStudents) {
            const data = JSON.parse(cachedStudents);
            renderStudents(data, date);
            await loadPastRecords(className, date);
            return;
        }

        let token = TOKEN;
        let res = await fetch(`${BACKEND_URL}/molek/users/students/by-class/?class=${encodeURIComponent(className)}`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (res.status === 401) {
            token = await refreshToken();
            if (!token) throw new Error('Session expired');
            res = await fetch(`${BACKEND_URL}/molek/users/students/by-class/?class=${encodeURIComponent(className)}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
        }

        if (!res.ok) {
            const errorData = await res.json();
            throw new Error(errorData.error || `HTTP ${res.status}`);
        }

        const data = await res.json();
        localStorage.setItem(cacheKey, JSON.stringify(data));
        renderStudents(data, date);
        await loadPastRecords(className, date);
    } catch (err) {
        console.error("Failed to load students:", err);
        showToast(`⚠️ Failed to load students: ${err.message}`, "error");
        document.getElementById('attendance-form')?.classList.add('hidden');
        document.getElementById('past-records')?.classList.add('hidden');
    }
}

function renderStudents(data, date) {
    const students = Array.isArray(data.students) ? data.students : [];
    currentClassId = data.class_id || '';

    const tbody = document.getElementById('student-list');
    const form = document.getElementById('attendance-form');
    const submitButton = document.getElementById('submit-button');
    const formMessage = document.getElementById('form-message');
    if (!tbody || !form || !submitButton || !formMessage) return;

    tbody.innerHTML = '';
    const today = new Date().toISOString().split('T')[0];

    if (date < today) {
        formMessage.textContent = "Cannot edit attendance for past dates.";
        formMessage.classList.remove('hidden');
        submitButton.disabled = true;
        form.classList.remove('hidden');
        return;
    } else {
        formMessage.classList.add('hidden');
        submitButton.disabled = false;
    }

    if (students.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td colspan="5" class="py-4 text-center text-gray-500">
                No students found in this class.
            </td>
        `;
        tbody.appendChild(tr);
        form.classList.remove('hidden');
        return;
    }

    students.forEach(s => {
        const tr = document.createElement('tr');
        tr.dataset.admission = s.admission_number;

        tr.innerHTML = `
            <td class="py-3 px-4 font-medium">${s.first_name} ${s.last_name}</td>
            <td class="py-3 px-4 text-center"><input type="radio" name="status_${s.admission_number}" value="present" checked></td>
            <td class="py-3 px-4 text-center"><input type="radio" name="status_${s.admission_number}" value="absent"></td>
            <td class="py-3 px-4 text-center"><input type="radio" name="status_${s.admission_number}" value="late"></td>
            <td class="py-3 px-4 text-center"><input type="radio" name="status_${s.admission_number}" value="excused"></td>
        `;
        tbody.appendChild(tr);
    });

    form.classList.remove('hidden');
}

async function loadPastRecords(className, date) {
    try {
        const cacheKey = `attendance_${className}_${date}`;
        const cachedRecords = localStorage.getItem(cacheKey);
        if (cachedRecords) {
            const records = JSON.parse(cachedRecords);
            renderPastRecords(records, date);
            return;
        }

        let token = TOKEN;
        let res = await fetch(`${BACKEND_URL}/molek/attendance/records/?class=${encodeURIComponent(className)}&date=${date}`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (res.status === 401) {
            token = await refreshToken();
            if (!token) throw new Error('Session expired');
            res = await fetch(`${BACKEND_URL}/molek/attendance/records/?class=${encodeURIComponent(className)}&date=${date}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
        }

        if (!res.ok) {
            const errorData = await res.json();
            throw new Error(errorData.error || `HTTP ${res.status}`);
        }

        const records = await res.json();
        localStorage.setItem(cacheKey, JSON.stringify(records));
        renderPastRecords(records, date);
    } catch (err) {
        console.error("Failed to load past records:", err);
        showToast(`⚠️ Failed to load past records: ${err.message}`, "error");
        document.getElementById('past-records')?.classList.add('hidden');
    }
}

function renderPastRecords(records, date) {
    const tbody = document.getElementById('past-records-list');
    if (!tbody) return;
    tbody.innerHTML = '';

    const today = new Date().toISOString().split('T')[0];
    const formMessage = document.getElementById('form-message');
    const submitButton = document.getElementById('submit-button');
    if (date < today && records.length > 0) {
        formMessage.textContent = "Attendance already recorded for this date.";
        formMessage.classList.remove('hidden');
        submitButton.disabled = true;
    }

    if (records.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td colspan="4" class="py-4 text-center text-gray-500">
                No attendance records for this date.
            </td>
        `;
        tbody.appendChild(tr);
        document.getElementById('past-records').classList.remove('hidden');
        return;
    }

    records.forEach(r => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="py-3 px-4 font-medium">${r.student_name}</td>
            <td class="py-3 px-4 text-center">${r.status}</td>
            <td class="py-3 px-4 text-center">${r.date}</td>
            <td class="py-3 px-4 text-center">${r.recorded_by || 'N/A'}</td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById('past-records').classList.remove('hidden');
}

async function submitAttendance(e) {
    e.preventDefault();

    const formData = [];
    const rows = document.querySelectorAll('#student-list tr');

    rows.forEach(row => {
        const admission = row.dataset.admission;
        const status = row.querySelector(`input[name="status_${admission}"]:checked`)?.value || 'present';
        formData.push({ admission_number: admission, status });
    });

    const payload = {
        class_id: currentClassId,
        records: formData,
        date: currentDate
    };

    try {
        let token = localStorage.getItem('access_token');
        let response = await fetch(`${BACKEND_URL}/molek/attendance/mark/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });

        if (response.status === 401) {
            token = await refreshToken();
            if (!token) throw new Error('Session expired');
            response = await fetch(`${BACKEND_URL}/molek/attendance/mark/`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });
        }

        const result = await response.json();

        if (response.ok) {
            showToast("✅ Attendance saved successfully!", "success");
            localStorage.removeItem(`attendance_${document.getElementById('class-select').value}_${payload.date}`);
            await loadPastRecords(document.getElementById('class-select').value, payload.date);
            // Reset form
            const tbody = document.getElementById('student-list');
            if (tbody) {
                tbody.querySelectorAll('input[type="radio"][value="present"]').forEach(input => input.checked = true);
            }
        } else {
            const errorMsg = result.error || result.errors.join(', ') || "Unknown error";
            showToast(`⚠️ Save failed: ${errorMsg}`, "warning");
        }
    } catch (err) {
        console.error("Network error:", err);
        showToast("🔴 Network error. Please check connection.", "error");
    }
}

function clearAuth() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    localStorage.removeItem('teacher_classes');
    Object.keys(localStorage).forEach(key => {
        if (key.startsWith('students_') || key.startsWith('attendance_')) {
            localStorage.removeItem(key);
        }
    });
    window.location.href = '/login.html';
}

document.addEventListener('DOMContentLoaded', async () => {
    if (window.location.pathname.includes('login.html')) {
        const form = document.getElementById('login-form');
        form?.addEventListener('submit', login);
        return;
    }

    const classes = await loadClasses();
    const classSelect = document.getElementById('class-select');
    const dateSelect = document.getElementById('date-select');

    if (dateSelect) {
        dateSelect.value = currentDate;
        dateSelect.addEventListener('change', (e) => {
            currentDate = e.target.value;
            const className = classSelect.value;
            if (className) {
                loadStudents(className, currentDate);
            }
        });
    }

    if (classSelect) {
        classSelect.addEventListener('change', (e) => {
            const className = e.target.value;
            if (className && currentDate) {
                loadStudents(className, currentDate);
            }
        });
        if (classes.length > 0) {
            classSelect.value = classes[0].name;
            loadStudents(classes[0].name, currentDate);
        }
    }

    const form = document.getElementById('attendance-form');
    form?.addEventListener('submit', submitAttendance);
});