const API_BASE_URL = 'https://molek-school-backend-production.up.railway.app';
const form = document.getElementById('login-form');
const errorDiv = document.getElementById('error-message');

form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = document.getElementById('email-input').value.trim();
    const password = document.getElementById('password-input').value.trim();

    // Clear previous errors
    errorDiv.classList.add('hidden');
    errorDiv.textContent = '';

    try {
        const response = await fetch(`${API_BASE_URL}/molek/users/login/admission/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Invalid login');
        }

        // Save tokens and user data
        localStorage.setItem('access_token', data.access);
        localStorage.setItem('refresh_token', data.refresh);
        localStorage.setItem('user', JSON.stringify(data.user));

        // Redirect to attendance dashboard
        window.location.href = '/attendance.html';

    } catch (err) {
        errorDiv.textContent = err.message;
        errorDiv.classList.remove('hidden');
    }
});