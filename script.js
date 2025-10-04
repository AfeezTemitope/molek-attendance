const BACKEND_URL = 'https://molek-school-backend-production.up.railway.app';
const ACCESS_TOKEN = localStorage.getItem('access_token');

if (!ACCESS_TOKEN) {
    alert("Please log in first.");
    window.location.href = '/index.html';
}

// Show toast notification
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');

    const styles = {
        success: 'bg-green-600 text-white',
        error: 'bg-red-600 text-white',
        warning: 'bg-yellow-600 text-black',
        info: 'bg-blue-600 text-white'
    };

    toast.className = `
        ${styles[type]} px-4 py-3 rounded-lg shadow-lg transform translate-x-full transition-transform duration-300 ease-in-out pointer-events-auto
    `;
    toast.textContent = message;

    container.appendChild(toast);

    // Animate in
    setTimeout(() => {
        toast.style.transform = 'translateX(0)';
    }, 10);

    // Auto remove after 5 seconds
    setTimeout(() => {
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => container.removeChild(toast), 300);
    }, 5000);
}

// Load teacher's classes
async function loadClasses() {
    try {
        const res = await fetch(`${BACKEND_URL}/molek/attendance/classes/`, {
            headers: { 'Authorization': `Bearer ${ACCESS_TOKEN}` }
        });

        if (!res.ok) throw new Error(`Failed to load classes (${res.status})`);

        const classes = await res.json();
        const select = document.getElementById('class-select');

        classes.forEach(cls => {
            const opt = document.createElement('option');
            opt.value = cls.name;
            opt.textContent = `${cls.name} (${cls.session_year})`;
            select.appendChild(opt);
        });
    } catch (err) {
        console.error(err);
        showToast("❌ Failed to load your classes", "error");
    }
}

// On DOM ready
document.addEventListener('DOMContentLoaded', () => {
    loadClasses(); // Load list of classes teacher teaches
});

// When class changes → load students
document.getElementById('class-select').addEventListener('change', async () => {
    const className = document.getElementById('class-select').value;
    if (!className) return;

    try {
        const res = await fetch(`${BACKEND_URL}/molek/users/students/by-class/?class=${encodeURIComponent(className)}`, {
            headers: { 'Authorization': `Bearer ${ACCESS_TOKEN}` }
        });

        if (!res.ok) throw new Error("Failed to fetch students");

        const data = await res.json();
        const students = data.students || [];
        const tbody = document.getElementById('student-list');
        tbody.innerHTML = '';

        if (students.length === 0) {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td colspan="5" class="py-4 text-center text-gray-500">No students in this class.</td>`;
            tbody.appendChild(tr);
            return;
        }

        students.forEach(s => {
            const tr = document.createElement('tr');
            tr.dataset.admission = s.admission_number;
            tr.className = "hover:bg-blue-50 transition-colors";

            tr.innerHTML = `
                <td class="py-3 px-4 font-medium">${s.first_name} ${s.last_name}</td>
                <td class="py-3 px-4 text-center"><input type="radio" name="status_${s.admission_number}" value="present" checked></td>
                <td class="py-3 px-4 text-center"><input type="radio" name="status_${s.admission_number}" value="absent"></td>
                <td class="py-3 px-4 text-center"><input type="radio" name="status_${s.admission_number}" value="late"></td>
                <td class="py-3 px-4 text-center"><input type="radio" name="status_${s.admission_number}" value="excused"></td>
            `;
            tbody.appendChild(tr);
        });

        document.getElementById('attendance-form').classList.remove('hidden');
    } catch (err) {
        console.error(err);
        showToast("⚠️ Failed to load students", "warning");
    }
});

// Submit Attendance
document.getElementById('attendance-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const formData = [];
    const rows = document.querySelectorAll('#student-list tr');

    rows.forEach(row => {
        const admission = row.dataset.admission;
        const status = row.querySelector(`input[name="status_${admission}"]:checked`).value;
        formData.push({ admission_number: admission, status });
    });

    const payload = {
        class_id: document.getElementById('class-select').value,
        records: formData
    };

    try {
        const response = await fetch(`${BACKEND_URL}/molek/attendance/mark/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${ACCESS_TOKEN}`
            },
            body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (response.ok) {
            showToast("✅ Attendance saved successfully!", "success");
        } else {
            showToast(`⚠️ Save failed: ${Object.values(result)[0]}`, "warning");
        }
    } catch (err) {
        console.error(err);
        showToast("🔴 Network error. Please check connection.", "error");
    }
});

// Logout function
function clearAuth() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
}