const API_BASE_URL = 'https://molek-school-backend-production.up.railway.app';
// const API_BASE_URL = 'http://127.0.0.1:8000'

const form = document.getElementById('login-form');
const errorDiv = document.getElementById('error-message');
const loginBtn = form.querySelector('button');

form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username-input').value.trim();
    const password = document.getElementById('password-input').value.trim();

    errorDiv.classList.add('hidden');
    errorDiv.textContent = '';
    loginBtn.disabled = true;
    loginBtn.innerHTML = `<span class="loader mr-2"></span> Logging in...`;

    try {
        console.log("🔐 Attempting login with:", username);

        const response = await fetch(`${API_BASE_URL}/molek/users/login/staff/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
            
        });
        console.log("Sending payload:", JSON.stringify({ username, password }));

        const data = await response.json();
        console.log("📦 Login response:", data);

        if (!response.ok) throw new Error(data.error || 'Invalid login');

        localStorage.setItem('access_token', data.access);
        localStorage.setItem('refresh_token', data.refresh);
        localStorage.setItem('user', JSON.stringify(data.user));

        console.log("✅ Tokens saved. Redirecting to attendance page...");
        window.location.href = '/attendance.html';
    } catch (err) {
        console.error("❌ Login failed:", err);
        errorDiv.textContent = err.message;
        errorDiv.classList.remove('hidden');
        loginBtn.disabled = false;
        loginBtn.textContent = 'Log In';
    }
});
