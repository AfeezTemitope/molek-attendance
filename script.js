const BACKEND_URL = 'https://molek-school-backend-production.up.railway.app';
const TOKEN = localStorage.getItem('access_token');

if (!TOKEN) {
    console.log("No access token found, redirecting to login");
    alert("Please log in first.");
    window.location.href = '/login.html';
}

// Show toast notification
function showToast(message, type = 'info') {
    console.log(`Displaying toast: ${message} (Type: ${type})`);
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
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => container.removeChild(toast), 300);
    }, 5000);
}

// Format date for display
function formatDate(date) {
    console.log(`Formatting date: ${date}`);
    return date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

// Load classes and set date
async function loadClasses() {
    console.log("Starting to load classes");
    const today = new Date();
    const dateInput = document.getElementById('attendance-date');
    const displayDate = document.getElementById('display-date');
    dateInput.value = today.toISOString().split('T')[0];
    displayDate.textContent = formatDate(today);
    console.log(`Set date to: ${dateInput.value}`);

    try {
        console.log(`Fetching classes from ${BACKEND_URL}/molek/attendance/classes/`);
        const res = await fetch(`${BACKEND_URL}/molek/attendance/classes/`, {
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });
        console.log(`Response status: ${res.status}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const classes = await res.json();
        console.log("Classes fetched:", classes);
        const select = document.getElementById('class-select');

        classes.forEach(cls => {
            console.log(`Adding class option: ${cls.name}`);
            const opt = document.createElement('option');
            opt.value = JSON.stringify({ id: cls.id, level: cls.level, section: cls.name.slice(-1).trim(), name: cls.name });
            opt.textContent = cls.name;
            select.appendChild(opt);
        });
    } catch (err) {
        console.error("Error loading classes:", err);
        showToast("❌ Failed to load classes", "error");
    }
}

// Check if attendance is already submitted
async function checkAttendanceSubmitted(classId, date) {
    console.log(`Checking attendance submission for classId: ${classId}, date: ${date}`);
    try {
        const res = await fetch(`${BACKEND_URL}/molek/attendance/check/?class_id=${classId}&date=${date}`, {
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });
        console.log(`Check attendance response status: ${res.status}`);
        const data = await res.json();
        console.log(`Attendance submitted status: ${data.submitted}`);
        return data.submitted;
    } catch (err) {
        console.error("Error checking attendance submission:", err);
        return false;
    }
}

// On class change → load students
document.getElementById('class-select').addEventListener('change', async () => {
    const val = document.getElementById('class-select').value;
    console.log(`Class selected: ${val}`);
    if (!val) {
        console.log("No class selected, exiting");
        return;
    }

    const { id, level, section, name } = JSON.parse(val);
    console.log(`Parsed class data - id: ${id}, level: ${level}, section: ${section}, name: ${name}`);
    document.getElementById('class-name').textContent = name;
    const date = document.getElementById('attendance-date').value;
    const form = document.getElementById('attendance-form');

    // Check if attendance is already submitted
    console.log(`Checking if attendance is submitted for class ${id} on ${date}`);
    const isSubmitted = await checkAttendanceSubmitted(id, date);
    if (isSubmitted) {
        console.log("Attendance already submitted, disabling form");
        form.classList.add('disabled-form', 'hidden');
        showToast("⚠️ Attendance for this class and date has already been submitted", "warning");
        return;
    } else {
        console.log("Attendance not submitted, enabling form");
        form.classList.remove('disabled-form', 'hidden');
    }

    try {
        console.log(`Fetching students for class ${level}, section ${section}`);
        const res = await fetch(
            `${BACKEND_URL}/molek/users/students/by-class/?class=${encodeURIComponent(level)}&section=${section}`,
            { headers: { 'Authorization': `Bearer ${TOKEN}` } }
        );
        console.log(`Students fetch response status: ${res.status}`);
        const data = await res.json();
        const students = data.students || [];
        console.log("Students fetched:", students);
        const tbody = document.getElementById('student-list');
        tbody.innerHTML = '';

        if (students.length === 0) {
            console.log("No students found for this class");
            tbody.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-gray-500">No students in this class.</td></tr>`;
            return;
        }

        students.forEach(s => {
            console.log(`Adding student to table: ${s.first_name} ${s.last_name}`);
            const tr = document.createElement('tr');
            tr.dataset.admission = s.admission_number;
            tr.innerHTML = `
                <td class="py-3 px-4 font-medium">${s.first_name} ${s.last_name}</td>
                <td class="py-3 px-4 text-center"><i class="fas fa-check-circle text-green-600 status-icon present" data-status="present"></i></td>
                <td class="py-3 px-4 text-center"><i class="fas fa-times-circle text-red-600 status-icon absent" data-status="absent"></i></td>
                <td class="py-3 px-4 text-center"><i class="fas fa-clock text-yellow-600 status-icon late" data-status="late"></i></td>
                <td class="py-3 px-4 text-center"><i class="fas fa-user-slash text-blue-600 status-icon excused" data-status="excused"></i></td>
            `;
            tbody.appendChild(tr);

            // Set default status
            tr.querySelector('.present').classList.add('status-selected');
        });

        // Handle status icon clicks
        document.querySelectorAll('.status-icon').forEach(icon => {
            icon.addEventListener('click', () => {
                const row = icon.closest('tr');
                console.log(`Status icon clicked for student ${row.dataset.admission}: ${icon.dataset.status}`);
                row.querySelectorAll('.status-icon').forEach(i => i.classList.remove('status-selected'));
                icon.classList.add('status-selected');
            });
        });
    } catch (err) {
        console.error("Error loading students:", err);
        showToast("⚠️ Failed to load students", "warning");
    }
});

// Submit Attendance
document.getElementById('attendance-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    console.log("Submitting attendance form");

    const formData = [];
    const rows = document.querySelectorAll('#student-list tr');

    rows.forEach(row => {
        const admission = row.dataset.admission;
        const status = row.querySelector('.status-selected').dataset.status;
        console.log(`Collecting attendance for student ${admission}: ${status}`);
        formData.push({ admission_number: admission, status });
    });

    const payload = {
        records: formData,
        date: document.getElementById('attendance-date').value,
        class_id: JSON.parse(document.getElementById('class-select').value).id
    };
    console.log("Attendance payload:", payload);

    try {
        console.log(`Sending attendance to ${BACKEND_URL}/molek/attendance/mark/`);
        const response = await fetch(`${BACKEND_URL}/molek/attendance/mark/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${TOKEN}`
            },
            body: JSON.stringify(payload)
        });
        console.log(`Attendance submission response status: ${response.status}`);
        const result = await response.json();
        console.log("Submission result:", result);

        if (response.ok) {
            console.log("Attendance saved successfully");
            showToast("✅ Attendance saved!", "success");
            document.getElementById('attendance-form').classList.add('disabled-form', 'hidden');
        } else {
            console.log("Attendance submission failed:", result);
            showToast(`⚠️ Save failed: ${Object.values(result)[0]}`, "warning");
        }
    } catch (err) {
        console.error("Network error during attendance submission:", err);
        showToast("🔴 Network error", "error");
    }
});

// Logout helper
function clearAuth() {
    console.log("Clearing authentication tokens and redirecting to login");
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    window.location.href = '/login.html';
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    console.log("DOM loaded, initializing...");
    loadClasses();
});