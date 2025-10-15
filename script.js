const BACKEND_URL = 'https://molek-school-backend-production.up.railway.app/molek';
// const BACKEND_URL = 'http://localhost:8000/molek';
const TOKEN = localStorage.getItem('access_token');

console.log("Backend URL initialized:", BACKEND_URL);
console.log("Token retrieved:", TOKEN ? "Found" : "Not found");

if (!TOKEN) {
    console.log("No access token detected, preparing redirect to login");
    alert("Please log in first.");
    console.log("Redirecting to /login.html");
    window.location.href = '/login.html';
}

// Show toast notification
function showToast(message, type = 'info') {
    console.log("Toast function called with message:", message, "and type:", type);
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    const styles = {
        success: 'bg-green-600 text-white',
        error: 'bg-red-600 text-white',
        warning: 'bg-yellow-600 text-black',
        info: 'bg-blue-600 text-white'
    };
    toast.className = `${styles[type]} px-4 py-3 rounded shadow-lg mt-2 pointer-events-auto`;
    toast.textContent = message;
    container.appendChild(toast);
    console.log("Toast added to container, setting timeout for removal");
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => container.removeChild(toast), 300);
    }, 5000);
}

// Format date for display
function formatDate(date) {
    console.log("Formatting date input:", date);
    return date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

// Load classes and set date
async function loadClasses() {
    console.log("loadClasses function started");
    const today = new Date();
    console.log("Current date set to:", today);
    const dateInput = document.getElementById('attendance-date');
    const displayDate = document.getElementById('display-date');
    dateInput.value = today.toISOString().split('T')[0];
    console.log("Date input value set to:", dateInput.value);
    displayDate.textContent = formatDate(today);
    console.log("Display date updated to:", displayDate.textContent);

    try {
        console.log("Attempting to fetch classes from:", `${BACKEND_URL}/attendance/classes/`);
        const res = await fetch(`${BACKEND_URL}/attendance/classes/`, {
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });
        console.log("Fetch response received, status:", res.status);
        if (!res.ok) {
            if (res.status === 401) {
                console.log("Unauthorized, attempting token refresh via login.js");
                const refreshed = await window.refreshToken();
                if (refreshed) {
                    TOKEN = localStorage.getItem('access_token'); // Update TOKEN
                    console.log("Retrying fetch after refresh");
                    return loadClasses(); // Retry the fetch
                }
            }
            throw new Error(`HTTP error! Status: ${res.status}`);
        }

        const classes = await res.json();
        console.log("Classes data parsed:", classes);
        const select = document.getElementById('class-select');
        select.innerHTML = '<option value="">Select a class</option>';
        console.log("Class select dropdown reset with default option");

        classes.forEach(cls => {
            console.log("Processing class:", cls.name);
            const opt = document.createElement('option');
            opt.value = JSON.stringify({ id: cls.id, level: cls.level, section: cls.section, name: cls.name });
            opt.textContent = cls.name;
            select.appendChild(opt);
            console.log("Option added for class:", cls.name);
        });
    } catch (err) {
        console.error("Error occurred in loadClasses:", err.message);
        showToast("❌ Failed to load classes", "error");
    }
}

// Check if attendance is already submitted
async function checkAttendanceSubmitted(classId, date) {
    console.log("checkAttendanceSubmitted called with classId:", classId, "and date:", date);
    try {
        console.log("Sending fetch request to:", `${BACKEND_URL}/attendance/check/?class_id=${classId}&date=${date}`);
        const res = await fetch(`${BACKEND_URL}/attendance/check/?class_id=${classId}&date=${date}`, {
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });
        console.log("Check attendance response status:", res.status);
        if (!res.ok) {
            if (res.status === 401) {
                console.log("Unauthorized, attempting token refresh via login.js");
                const refreshed = await window.refreshToken();
                if (refreshed) {
                    TOKEN = localStorage.getItem('access_token'); // Update TOKEN
                    console.log("Retrying check after refresh");
                    return checkAttendanceSubmitted(classId, date);
                }
            }
            throw new Error(`HTTP error! Status: ${res.status}`);
        }
        const data = await res.json();
        console.log("Check attendance data received:", data);
        return data.submitted;
    } catch (err) {
        console.error("Error in checkAttendanceSubmitted:", err.message);
        return false;
    }
}

// On class change → load students
document.getElementById('class-select').addEventListener('change', async () => {
    console.log("Class select change event triggered");
    const val = document.getElementById('class-select').value;
    console.log("Selected value:", val);
    if (!val) {
        console.log("No value selected, exiting event listener");
        return;
    }

    const { id, level, section, name } = JSON.parse(val);
    console.log("Parsed class data:", { id, level, section, name });
    document.getElementById('class-name').textContent = name;
    console.log("Class name displayed:", name);
    const date = document.getElementById('attendance-date').value;
    const form = document.getElementById('attendance-form');

    console.log("Checking attendance submission for class:", id, "on date:", date);
    const isSubmitted = await checkAttendanceSubmitted(id, date);
    if (isSubmitted) {
        console.log("Attendance already submitted, applying disabled state");
        form.classList.add('disabled-form', 'hidden');
        showToast("⚠️ Attendance for this class and date has already been submitted", "warning");
    } else {
        console.log("Attendance not submitted, enabling form");
        form.classList.remove('disabled-form', 'hidden');
    }

    try {
        console.log("Fetching students for level:", level, "section:", section);
        const res = await fetch(
            `${BACKEND_URL}/attendance/users/students/by-class/?class=${encodeURIComponent(level)}&section=${section}`,
            { headers: { 'Authorization': `Bearer ${TOKEN}` } }
        );
        console.log("Students fetch response status:", res.status);
        if (!res.ok) {
            if (res.status === 401) {
                console.log("Unauthorized, attempting token refresh via login.js");
                const refreshed = await window.refreshToken();
                if (refreshed) {
                    TOKEN = localStorage.getItem('access_token'); // Update TOKEN
                    console.log("Retrying fetch after refresh");
                    return document.getElementById('class-select').dispatchEvent(new Event('change')); // Retry
                }
            }
            throw new Error(`HTTP error! Status: ${res.status}`);
        }
        const data = await res.json();
        console.log("Students data received:", data.students);
        const students = data.students || [];
        const tbody = document.getElementById('student-list');
        tbody.innerHTML = '';
        console.log("Student list tbody cleared");

        if (students.length === 0) {
            console.log("No students found, adding placeholder row");
            tbody.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-gray-500">No students in this class.</td></tr>`;
            return;
        }

        students.forEach(s => {
            console.log("Adding student to table:", `${s.first_name} ${s.last_name}`);
            const tr = document.createElement('tr');
            tr.dataset.admission = s.admission_number;
            tr.innerHTML = `
                <td class="py-3 px-4 font-medium">${s.first_name} ${s.last_name}</td>
                <td class="py-3 px-4 text-center"><i class="fas fa-check-circle text-green-600 status-icon" data-status="present"></i></td>
                <td class="py-3 px-4 text-center"><i class="fas fa-times-circle text-red-600 status-icon" data-status="absent"></i></td>
                <td class="py-3 px-4 text-center"><i class="fas fa-clock text-yellow-600 status-icon" data-status="late"></i></td>
                <td class="py-3 px-4 text-center"><i class="fas fa-user-slash text-blue-600 status-icon" data-status="excused"></i></td>
            `;
            tbody.appendChild(tr);
            tr.querySelector('.status-icon').classList.add('active'); // Default to first icon (present)
            console.log("Student row added with default status");
        });

        document.querySelectorAll('.status-icon').forEach(icon => {
            icon.addEventListener('click', () => {
                console.log("Status icon clicked");
                const row = icon.closest('tr');
                console.log("Row identified for student:", row.dataset.admission);
                row.querySelectorAll('.status-icon').forEach(i => i.classList.remove('active'));
                icon.classList.add('active');
                console.log("Status updated to:", icon.dataset.status);
            });
        });
    } catch (err) {
        console.error("Error loading students:", err.message);
        showToast("⚠️ Failed to load students", "warning");
    }
});

// Submit Attendance
document.getElementById('attendance-form').addEventListener('submit', async (e) => {
    console.log("Submit event triggered on attendance form");
    e.preventDefault();

    const formData = [];
    const rows = document.querySelectorAll('#student-list tr');
    console.log("Total rows to process:", rows.length);

    rows.forEach(row => {
        const admission = row.dataset.admission;
        const status = row.querySelector('.active').dataset.status;
        console.log("Collecting data for student:", admission, "with status:", status);
        formData.push({ admission_number: admission, status });
    });

    const payload = {
        records: formData,
        date: document.getElementById('attendance-date').value,
        class_id: JSON.parse(document.getElementById('class-select').value).id
    };
    console.log("Prepared payload for submission:", payload);

    try {
        console.log("Sending attendance data to:", `${BACKEND_URL}/attendance/mark/`);
        const response = await fetch(`${BACKEND_URL}/attendance/mark/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${TOKEN}`
            },
            body: JSON.stringify(payload)
        });
        console.log("Attendance submission response status:", response.status);
        if (!response.ok) {
            if (response.status === 401) {
                console.log("Unauthorized, attempting token refresh via login.js");
                const refreshed = await window.refreshToken();
                if (refreshed) {
                    TOKEN = localStorage.getItem('access_token'); // Update TOKEN
                    console.log("Retrying submission after refresh");
                    return document.getElementById('attendance-form').dispatchEvent(new Event('submit')); // Retry
                }
            }
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        const result = await response.json();
        console.log("Submission result received:", result);

        if (response.ok) {
            console.log("Attendance saved successfully");
            showToast("✅ Attendance saved!", "success");
            document.getElementById('attendance-form').classList.add('disabled-form', 'hidden');
            console.log("Form disabled and hidden after successful submission");
        } else {
            console.log("Attendance submission failed with result:", result);
            showToast(`⚠️ Save failed: ${Object.values(result)[0]}`, "warning");
        }
    } catch (err) {
        console.error("Network error during submission:", err.message);
        showToast("🔴 Network error", "error");
    }
});

// Logout helper
function clearAuth() {
    console.log("Logout initiated in script.js");
    window.clearAuth(); // Call the login.js version
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    console.log("script.js DOM content loaded, initialization starting");
    const accessToken = localStorage.getItem('access_token');
    const refreshToken = localStorage.getItem('refresh_token');
    if (accessToken && refreshToken) {
        console.log("Tokens found, scheduling refresh via login.js");
        window.scheduleTokenRefresh(); // Trigger refresh from login.js
    }
    loadClasses();
    console.log("loadClasses function called on DOM load");
});