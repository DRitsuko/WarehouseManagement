// ==================== AUTH.JS ====================
// Authentication and authorization functions

// Global state for authentication
let token = localStorage.getItem('token');
let currentUser = null;

// Display login form
function showLogin() {
    const loginHtml = `
        <div id="login-modal" style="display: block; position: fixed; z-index: 1; left: 0; top: 0; width: 100%; height: 100%; overflow: auto; background-color: rgba(0,0,0,0.4);">
            <div style="background-color: #fefefe; margin: 15% auto; padding: 20px; border: 1px solid #888; width: 80%; max-width: 300px;">
                <h3>Вход в систему</h3>
                <form id="login-form">
                    <label>Логин:</label>
                    <input type="text" id="username" required>
                    <label>Пароль:</label>
                    <input type="password" id="password" required>
                    <button type="submit">Войти</button>
                </form>
            </div>
        </div>
    `;
    document.body.innerHTML = loginHtml;
    document.getElementById('login-form').addEventListener('submit', login);
}

// Handle login submission
async function login(event) {
    event.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        if (response.ok) {
            const data = await response.json();
            token = data.token || data.Token;
            const role = data.role || data.Role;
            currentUser = { username, role };
            localStorage.setItem('token', token);
            localStorage.setItem('username', username);
            localStorage.setItem('role', role);
            document.body.innerHTML = '';
            initializeApp();
        } else {
            alert('Неверные учетные данные');
        }
    } catch (error) {
        console.error('Login error:', error);
        alert('Ошибка входа');
    }
}

// Logout handler
function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('role');
    token = null;
    currentUser = null;
    showLogin();
}

// Initialize the app after successful login
function initializeApp() {
    fetch('index.html')
        .then(response => response.text())
        .then(html => {
            document.body.innerHTML = html;
            document.getElementById('username').textContent = currentUser.username;
            showPage('dashboard');
            loadDashboard();

            // Add logout event listener
            document.getElementById('logout-btn').addEventListener('click', logout);

            // Add filter event listeners
            document.getElementById('search-input').addEventListener('input', loadProducts);
            document.getElementById('category-filter').addEventListener('change', loadProducts);
            document.getElementById('low-stock-filter').addEventListener('change', loadProducts);

            // Add form submit listeners
            document.getElementById('product-form').addEventListener('submit', handleProductFormSubmit);
            document.getElementById('arrival-form').addEventListener('submit', handleArrivalFormSubmit);
            document.getElementById('writeoff-form').addEventListener('submit', handleWriteoffFormSubmit);
            document.getElementById('inventory-form').addEventListener('submit', handleInventoryFormSubmit);
            document.getElementById('transfer-form').addEventListener('submit', handleTransferFormSubmit);
            document.getElementById('supplier-form').addEventListener('submit', handleSupplierFormSubmit);

            // Disable add product button for non-admin users
            const addProductBtn = document.getElementById('add-product-btn');
            if (currentUser.role !== 'admin') {
                addProductBtn.disabled = true;
                addProductBtn.style.opacity = '0.5';
                addProductBtn.title = 'Только администраторы могут выполнять это действие';
            }
        });
}

// Start authentication on page load
document.addEventListener('DOMContentLoaded', function() {
    if (token) {
        currentUser = {
            username: localStorage.getItem('username'),
            role: localStorage.getItem('role')
        };
        initializeApp();
    } else {
        showLogin();
    }
});
