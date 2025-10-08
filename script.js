const BACKEND_URL = 'https://molek-school-backend-production.up.railway.app';
// const BACKEND_URL = 'http://localhost:8000';
const TOKEN = localStorage.getItem('access_token');

if (!TOKEN) {
    alert("Please log in first.");
    window.location.href = "/login.html";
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

    toast.className = `${styles[type]} px-4 py-3 rounded shadow mt-2 pointer-events-auto`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => container.removeChild(toast), 300);
    }, 5000);
}

// Load teacher's classes and students
async function loadClasses() {
    try {
        const res = await fetch(`${BACKEND_URL}/molek/attendance/classes/`, {
            headers: {
                'Authorization': `Bearer ${TOKEN}`,
                'Content-Type': 'application/json'
            }
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const classesData = await res.json();
        const select = document.getElementById('class-select');

        // Clear dropdown
        select.innerHTML = '<option value="">Choose a class...</option>';

        classesData.forEach(cls => {
            const opt = document.createElement('option');
            opt.value = cls.class_name;
            opt.textContent = `${cls.class_name} (${cls.count} students)`;
            select.appendChild(opt);
        });
    } catch (err) {
        console.error("Failed to load classes:", err);
        showToast("❌ Failed to load your classes", "error");
    }
}

// On class change → show student list
document.getElementById('class-select').addEventListener('change', async (e) => {
    const className = e.target.value;
    if (!className) return;

    try {
        const res = await fetch(`${BACKEND_URL}/molek/attendance/classes/`, {
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });

        const classesData = await res.json();
        const selectedClass = classesData.find(c => c.class_name === className);
        const tbody = document.getElementById('student-list');
        tbody.innerHTML = '';

        if (!selectedClass || selectedClass.students.length === 0) {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td colspan="5" class="py-4 text-center text-gray-500">No students found.</td>`;
            tbody.appendChild(tr);
            return;
        }

        selectedClass.students.forEach(s => {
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

        document.getElementById('attendance-form').classList.remove('hidden');
    } catch (err) {
        console.error("Failed to render students:", err);
        showToast("⚠️ Could not load students", "warning");
    }
});

// Submit Attendance
document.getElementById('attendance-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const formData = [];
    const rows = document.querySelectorAll('#student-list tr');

    rows.forEach(row => {
        const admission = row.dataset.admission;
        const status = row.querySelector(`input[name="status_${admission}"]:checked`)?.value || 'present';
        formData.push({ admission_number: admission, status });
    });

    const payload = { records: formData };

    try {
        const response = await fetch(`${BACKEND_URL}/molek/attendance/mark/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${TOKEN}`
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
        showToast("🔴 Network error", "error");
    }
});

// Logout helper
function clearAuth() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    window.location.href = '/login.html';
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    loadClasses();
});