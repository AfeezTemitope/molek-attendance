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

// Refresh access token
async function refreshToken() {
    console.log("Attempting to refresh access token in login.js");
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
        console.log("No refresh token available");
        return false;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/molek/users/token/refresh/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh: refreshToken })
        });
        console.log("Refresh token response status:", res.status);
        if (!res.ok) throw new Error(`HTTP error! Status: ${res.status}`);

        const data = await res.json();
        console.log("New tokens received:", data);
        localStorage.setItem('access_token', data.access);
        localStorage.setItem('refresh_token', data.refresh);
        console.log("Tokens updated in localStorage");
        return true;
    } catch (err) {
        console.error("Token refresh failed:", err.message);
        clearAuth();
        return false;
    }
}

// Schedule token refresh
function scheduleTokenRefresh() {
    console.log("Scheduling token refresh in login.js");
    const refreshInterval = 4 * 60 * 1000; // 4 minutes before 5-minute access token expires
    setInterval(async () => {
        console.log("Checking if token needs refresh");
        const success = await refreshToken();
        if (!success) {
            console.log("Refresh failed, stopping interval and clearing auth");
            clearInterval();
        }
    }, refreshInterval);
}

// Logout helper
function clearAuth() {
    console.log("Logout initiated in login.js");
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    console.log("Tokens and user data cleared");
    window.location.href = '/login.html';
    console.log("Redirected to login page");
}

// Export functions for use in other scripts
window.refreshToken = refreshToken;
window.scheduleTokenRefresh = scheduleTokenRefresh;
window.clearAuth = clearAuth;

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    console.log("login.js DOM content loaded");
    const accessToken = localStorage.getItem('access_token');
    const refreshToken = localStorage.getItem('refresh_token');
    if (accessToken && refreshToken) {
        console.log("Tokens found, scheduling refresh");
        scheduleTokenRefresh();
    }
});