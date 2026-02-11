let token = localStorage.getItem('token');
let currentUser = null;

document.addEventListener('DOMContentLoaded', function() {
    if (token) {
        // User is logged in, initialize app
        currentUser = {
            username: localStorage.getItem('username'),
            role: localStorage.getItem('role')
        };
        initializeApp();
    } else {
        // Show login form
        showLogin();
    }
});

// Mobile helpers: detect mobile width and re-render products on resize (debounced)
function isMobile() { return window.innerWidth <= 600; }
let _resizeTimeout;
window.addEventListener('resize', () => {
    clearTimeout(_resizeTimeout);
    _resizeTimeout = setTimeout(() => {
        const productsPage = document.getElementById('products');
        if (productsPage && productsPage.style.display !== 'none') {
            // re-render current products view when on products page
            loadProducts();
        }
    }, 220);
});

function showLogin() {
    // Create login form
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
            token = data.token;
            currentUser = { username, role: data.role };
            localStorage.setItem('token', token);
            document.body.innerHTML = ''; // Clear login
            initializeApp();
        } else {
            alert('Неверные учетные данные');
        }
    } catch (error) {
        console.error('Login error:', error);
        alert('Ошибка входа');
    }
}

function initializeApp() {
    // Load the main HTML content
    fetch('index.html')
        .then(response => response.text())
        .then(html => {
            document.body.innerHTML = html;
            document.getElementById('username').textContent = currentUser.username;
            showPage('dashboard');
            loadDashboard();

            // Add logout event listener after HTML is loaded
            document.getElementById('logout-btn').addEventListener('click', function() {
                localStorage.removeItem('token');
                localStorage.removeItem('username');
                localStorage.removeItem('role');
                token = null;
                currentUser = null;
                showLogin();
            });

            // Add filter event listeners
            document.getElementById('search-input').addEventListener('input', loadProducts);
            document.getElementById('category-filter').addEventListener('change', loadProducts);
            document.getElementById('low-stock-filter').addEventListener('change', loadProducts);

            // Add product form submit listener AFTER HTML is loaded
            document.getElementById('product-form').addEventListener('submit', handleProductFormSubmit);
            
            // Add operation form listeners AFTER HTML is loaded
            document.getElementById('arrival-form').addEventListener('submit', handleArrivalFormSubmit);
            document.getElementById('writeoff-form').addEventListener('submit', handleWriteoffFormSubmit);
            document.getElementById('inventory-form').addEventListener('submit', handleInventoryFormSubmit);
            
            // Add supplier form submit listener AFTER HTML is loaded
            document.getElementById('supplier-form').addEventListener('submit', handleSupplierFormSubmit);

            // Disable add product button for non-admin users (manager not allowed)
            const addProductBtn = document.getElementById('add-product-btn');
            if (currentUser.role !== 'admin') {
                addProductBtn.disabled = true;
                addProductBtn.style.opacity = '0.5';
            }
        });
}

function showPage(pageId) {
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => page.style.display = 'none');
    document.getElementById(pageId).style.display = 'block';

    switch(pageId) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'products':
            loadProducts();
            break;
        case 'operations':
            loadOperations();
            break;
        case 'suppliers':
            loadSuppliers();
            break;
    }
}

async function loadDashboard() {
    // Load top 10 low stock alerts
    try {
        const response = await fetch('/api/products?lowStock=true', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const products = await response.json();
        const top10LowStock = products.slice(0, 10);
        const lowStockList = document.getElementById('low-stock-list');
        lowStockList.innerHTML = top10LowStock.map(p =>
            `<p><strong>${p.article}</strong> ${p.name}: ${p.currentStock} ${p.unit} (мин: ${p.minStock})</p>`
        ).join('');
    } catch (error) {
        console.error('Error loading low stock:', error);
    }

    // Load weekly movement chart
    loadMovementChart();
}

async function loadMovementChart() {
    const from = new Date();
    from.setDate(from.getDate() - 7);
    const to = new Date();

    try {
        const canvas = document.getElementById('movementChart');
        if (!canvas) {
            console.warn('Canvas not found, retrying...');
            setTimeout(loadMovementChart, 200);
            return;
        }

        // Set canvas dimensions BEFORE getting context
        canvas.width = 800;
        canvas.height = 350;

        const response = await fetch(`/api/reports/movement?from=${from.toISOString().split('T')[0]}&to=${to.toISOString().split('T')[0]}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
            console.error('API error:', response.status);
            return;
        }
        
        const data = await response.json();
        console.log('Movement chart data:', data);

        if (!data || data.length === 0) {
            console.warn('No data for chart');
            return;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            console.error('Cannot get canvas context');
            return;
        }

        // Destroy existing chart SAFELY
        if (window.movementChart && typeof window.movementChart.destroy === 'function') {
            window.movementChart.destroy();
        }

        // Create chart
        window.movementChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: data.map(item => item.article),
                datasets: [
                    {
                        label: 'Приход',
                        data: data.map(item => item.incoming),
                        backgroundColor: 'rgba(75, 192, 192, 0.6)',
                        borderColor: 'rgba(75, 192, 192, 1)',
                        borderWidth: 1
                    },
                    {
                        label: 'Расход',
                        data: data.map(item => item.outgoing),
                        backgroundColor: 'rgba(255, 99, 132, 0.6)',
                        borderColor: 'rgba(255, 99, 132, 1)',
                        borderWidth: 1
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
        
        console.log('✓ Chart rendered successfully');
    } catch (error) {
        console.error('Error loading movement chart:', error);
    }
}

async function loadProducts() {
    const search = document.getElementById('search-input').value;
    const category = document.getElementById('category-filter').value;
    const lowStock = document.getElementById('low-stock-filter').checked;
    const minPrice = document.getElementById('min-price').value;
    const maxPrice = document.getElementById('max-price').value;

    let url = '/api/products?';
    const params = [];
    if (search) params.push(`search=${encodeURIComponent(search)}`);
    if (category) params.push(`category=${encodeURIComponent(category)}`);
    if (lowStock) params.push('lowStock=true');
    if (minPrice) params.push(`minPrice=${encodeURIComponent(minPrice)}`);
    if (maxPrice) params.push(`maxPrice=${encodeURIComponent(maxPrice)}`);
    url += params.join('&');

    try {
        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
            console.error('Error loading products:', response.status);
            if (response.status === 401) {
                console.error('Unauthorized - token expired?');
            }
            return;
        }
        
        const products = await response.json();
n        const table = document.getElementById('products-table');
        const tbody = table ? table.querySelector('tbody') : null;
        const cardsContainer = document.getElementById('products-cards');

        if (isMobile()) {
            // Mobile: render cards list instead of table
            if (table) table.style.display = 'none';
            if (cardsContainer) {
                cardsContainer.style.display = 'block';
                cardsContainer.innerHTML = products.map(p => `
                    <div class="product-card">
                        <div class="card-header"><strong>${p.article}</strong></div>
                        <div class="card-body">
                            <div class="card-name">${p.name}</div>
                            <div>Категория: ${p.category}</div>
                            <div>Остаток: <span class="${p.currentStock < p.minStock ? 'low-stock' : ''}">${p.currentStock}</span> (мин: ${p.minStock})</div>
                            <div>Закуп: ${p.purchasePrice} <span style="margin:0 6px">|</span> Розн: ${p.retailPrice}</div>
                        </div>
                        <div class="card-actions">
                            <button onclick="openProductQR(${p.id})">QR</button>
                            <button onclick="deleteProduct(${p.id})" ${currentUser.role !== 'admin' ? 'disabled' : ''}>Удалить</button>
                        </div>
                    </div>
                `).join('');
            }
        } else {
            // Desktop/tablet: regular table view
            if (table) table.style.display = '';
            if (cardsContainer) cardsContainer.style.display = 'none';
            if (!tbody) {
                console.error('Products table not found');
                return;
            }
            tbody.innerHTML = products.map(p => `
                <tr>
                    <td>${p.article}</td>
                    <td>${p.name}</td>
                    <td>${p.category}</td>
                    <td class="${p.currentStock < p.minStock ? 'low-stock' : ''}">${p.currentStock}</td>
                    <td>${p.minStock}</td>
                    <td>${p.purchasePrice}</td>
                    <td>${p.retailPrice}</td>
                    <td>
                        <button onclick="deleteProduct(${p.id})" ${currentUser.role !== 'admin' ? 'disabled' : ''}>Удалить</button>
                        <button onclick="openProductQR(${p.id})">QR</button>
                    </td>
                </tr>
            `).join('');
        }

n        // Populate category filter only if not already populated
        const categoryFilter = document.getElementById('category-filter');
        if (categoryFilter && categoryFilter.options.length <= 1) {
            const allResponse = await fetch('/api/products', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (allResponse.ok) {
                const allProducts = await allResponse.json();
                const categories = [...new Set(allProducts.map(p => p.category))];
                categoryFilter.innerHTML = '<option value="">Все категории</option>' +
                    categories.map(cat => `<option value="${cat}">${cat}</option>`).join('');
                categoryFilter.value = category;
            }
        }
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

async function loadOperations() {
    try {
        const response = await fetch('/api/operations', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const operations = await response.json();

        const tbody = document.querySelector('#operations-table tbody');
        tbody.innerHTML = operations.map(o => `
            <tr>
                <td>${new Date(o.dateOperation).toLocaleDateString()}</td>
                <td>${o.product.article} - ${o.product.name}</td>
                <td>${o.operationType}</td>
                <td>${o.quantity}</td>
                <td>${o.pricePerUnit || ''}</td>
                <td>${o.documentNumber || ''}</td>
                <td>${o.employee}</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading operations:', error);
    }
}

function openProductModal(productId = null) {
    const modal = document.getElementById('product-modal');
    const form = document.getElementById('product-form');
    const title = document.getElementById('product-modal-title');

    if (productId) {
        title.textContent = 'Редактировать товар';
        // Load product data
        fetch(`/api/products/${productId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
        .then(response => response.json())
        .then(product => {
            document.getElementById('product-id').value = product.id;
            document.getElementById('article').value = product.article;
            document.getElementById('name').value = product.name;
            document.getElementById('category').value = product.category;
            document.getElementById('unit').value = product.unit;
            document.getElementById('purchase-price').value = product.purchasePrice;
            document.getElementById('retail-price').value = product.retailPrice;
            document.getElementById('min-stock').value = product.minStock;
            document.getElementById('current-stock').value = product.currentStock;
        });
    } else {
        title.textContent = 'Добавить товар';
        form.reset();
        document.getElementById('product-id').value = '';
    }

    modal.style.display = 'block';
}

function editProduct(productId) {
    // Backward compatible wrapper used by inline onclick handlers
    openProductModal(productId);
}

let currentQrScanner = null;

function closeModal() {
    document.getElementById('product-modal').style.display = 'none';
    document.getElementById('arrival-modal').style.display = 'none';
    document.getElementById('writeoff-modal').style.display = 'none';
    document.getElementById('inventory-modal').style.display = 'none';
    document.getElementById('supplier-modal').style.display = 'none';
    document.getElementById('product-qr-modal').style.display = 'none';
    document.getElementById('scan-qr-modal').style.display = 'none';
    document.getElementById('product-form').reset();
    document.getElementById('arrival-form').reset();
    document.getElementById('writeoff-form').reset();
    document.getElementById('inventory-form').reset();

    // Stop QR scanner if running
    try {
        if (currentQrScanner) {
            currentQrScanner.stop().then(() => { currentQrScanner = null; document.getElementById('qr-scan-result').textContent = ''; }).catch(err => console.warn('Error stopping scanner:', err));
        }
    } catch (e) {
        console.warn('QR stop error', e);
    }
}

async function handleProductFormSubmit(event) {
    event.preventDefault();
    console.log('Product form submitted');

    // Validate required fields
    const article = document.getElementById('article').value.trim();
    const name = document.getElementById('name').value.trim();
    const category = document.getElementById('category').value.trim();
    const unit = document.getElementById('unit').value.trim();
    const purchasePrice = document.getElementById('purchase-price').value;
    const retailPrice = document.getElementById('retail-price').value;
    const minStock = document.getElementById('min-stock').value;
    const currentStock = document.getElementById('current-stock').value;

    if (!article || !name || !category || !unit || !purchasePrice || !retailPrice || !minStock || !currentStock) {
        alert('Заполните все поля!');
        return;
    }

    const product = {
        id: parseInt(document.getElementById('product-id').value) || 0,
        article: article,
        name: name,
        category: category,
        unit: unit,
        purchasePrice: parseFloat(purchasePrice),
        retailPrice: parseFloat(retailPrice),
        minStock: parseInt(minStock),
        currentStock: parseInt(currentStock)
    };

    const method = product.id ? 'PUT' : 'POST';
    const url = product.id ? `/api/products/${product.id}` : '/api/products';

    try {
        console.log('Sending fetch request:', method, url);
        
        const response = await fetch(url, {
            method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(product)
        });

        console.log('Response status:', response.status);

        if (response.ok) {
            console.log('Product saved successfully');
            const sucessMessage = product.id ? 'Товар обновлен!' : 'Товар добавлен!';
            alert(sucessMessage);
            
            console.log('Closing modal');
            closeModal();
            
            console.log('Showing products page');
            showPage('products');
            
            console.log('Loading products list');
            await loadProducts();
            
            console.log('Resetting form');
            document.getElementById('product-form').reset();
            
            console.log('Product save completed successfully');
        } else {
            const error = await response.text();
            console.error('Error response:', error);
            alert('Ошибка сохранения товара: ' + error);
        }
    } catch (error) {
        console.error('Exception during product save:', error);
        alert('Ошибка сохранения товара: ' + error.message);
    }
}

async function deleteProduct(id) {
    if (confirm('Вы уверены, что хотите удалить этот товар?')) {
        try {
            const response = await fetch(`/api/products/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                loadProducts();
            } else {
                alert('Ошибка удаления товара');
            }
        } catch (error) {
            console.error('Error deleting product:', error);
        }
    }
}

function openArrivalModal() {
    const modal = document.getElementById('arrival-modal');
    document.getElementById('arrival-form').reset();
    
    // Load products for dropdown
    loadProductsForSelect('arrival-product');
    
    // Load suppliers for dropdown
    loadSuppliersForSelect('arrival-supplier');
    
    modal.style.display = 'block';
}

function openWriteOffModal() {
    const modal = document.getElementById('writeoff-modal');
    document.getElementById('writeoff-form').reset();
    
    // Load products for dropdown
    loadProductsForSelect('writeoff-product');
    
    modal.style.display = 'block';
}

function openInventoryModal() {
    const modal = document.getElementById('inventory-modal');
    document.getElementById('inventory-form').reset();
    
    // Load products for dropdown
    loadProductsForSelect('inventory-product');
    
    // Add change listener to update current stock
    document.getElementById('inventory-product').addEventListener('change', updateInventoryCurrent);
    
    modal.style.display = 'block';
}

async function loadProductsForSelect(selectId) {
    try {
        const response = await fetch('/api/products', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const products = await response.json();
        const select = document.getElementById(selectId);
        select.innerHTML = '<option value="">-- Выберите товар --</option>' +
            products.map(p => `<option value="${p.id}">${p.article} - ${p.name}</option>`).join('');
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

async function loadSuppliersForSelect(selectId) {
    try {
        const response = await fetch('/api/suppliers', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const suppliers = await response.json();
        const select = document.getElementById(selectId);
        select.innerHTML = '<option value="">-- Выберите поставщика --</option>' +
            suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    } catch (error) {
        console.error('Error loading suppliers:', error);
    }
}

async function updateInventoryCurrent() {
    const productId = document.getElementById('inventory-product').value;
    if (!productId) return;
    
    try {
        const response = await fetch(`/api/products/${productId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const product = await response.json();
        document.getElementById('inventory-current').value = product.currentStock;
    } catch (error) {
        console.error('Error loading product:', error);
    }
}

// Ensure QR modal elements and libraries exist; returns true if modals were injected
async function ensureQrModalExists() {
    let injected = false;

    // If modals don't exist, inject their HTML to body
    if (!document.getElementById('product-qr-modal') || !document.getElementById('scan-qr-modal')) {
        const modalHtml = `
        <!-- Product QR Modal (injected) -->
        <div id="product-qr-modal" class="modal">
            <div class="modal-content">
                <span class="close" onclick="closeModal()">&times;</span>
                <h3>QR код товара</h3>
                <div id="qrcode" style="text-align:center; margin: 10px;"></div>
                <div style="text-align:center; margin-top:10px;">
                    <button id="download-qr-btn">Скачать QR</button>
                </div>
            </div>
        </div>
        <!-- Scan QR Modal (injected) -->
        <div id="scan-qr-modal" class="modal">
            <div class="modal-content">
                <span class="close" onclick="closeModal()">&times;</span>
                <h3>Сканирование QR кода</h3>
                <div id="qr-reader" style="width:100%;"></div>
                <div id="qr-scan-result" style="margin-top:10px; text-align:center;"></div>
                <div style="text-align:center; margin-top:10px;">
                    <button id="stop-qr-btn">Остановить сканирование</button>
                </div>
            </div>
        </div>`;

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        injected = true;
    }

    // Ensure qrcodejs is loaded
    if (typeof QRCode === 'undefined') {
        await new Promise(resolve => {
            const s = document.createElement('script');
            s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
            s.onload = () => resolve(true);
            s.onerror = () => resolve(false);
            document.head.appendChild(s);
        });
    }

    // Ensure html5-qrcode is loaded
    if (typeof Html5Qrcode === 'undefined') {
        await new Promise(resolve => {
            const s = document.createElement('script');
            s.src = 'https://unpkg.com/html5-qrcode@2.3.8/minified/html5-qrcode.min.js';
            s.onload = () => resolve(true);
            s.onerror = () => resolve(false);
            document.head.appendChild(s);
        });
    }

    return injected;
}

// QR generation and scanning
async function openProductQR(productId) {
    try {
        await ensureQrModalExists();
        const response = await fetch(`/api/products/${productId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!response.ok) {
            alert('Ошибка загрузки товара');
            return;
        }
        const product = await response.json();
        const modal = document.getElementById('product-qr-modal');
        const qrDiv = document.getElementById('qrcode');
        if (!modal || !qrDiv) {
            alert('QR modal или контейнер QR не найдены. Обновите страницу.');
            return;
        }
        qrDiv.innerHTML = '';

        // QR content: use product article
        const content = product.article || String(product.id);

        // Helper to set image from data URL
        function setImgFromDataUrl(dataUrl) {
            if (!qrDiv) return;
            qrDiv.innerHTML = '';
            const img = document.createElement('img');
            img.src = dataUrl;
            img.alt = `QR ${product.article || product.id}`;
            qrDiv.appendChild(img);
        }

        // Fallback to external QR API
        function fallbackToApi() {
            const apiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(content)}`;
            qrDiv.innerHTML = `<img src="${apiUrl}" alt="QR">`;
        }

        // Try native QRCode (qrcodejs)
        let generated = false;
        if (typeof QRCode === 'function') {
            try {
                new QRCode(qrDiv, { text: content, width: 250, height: 250 });
                generated = true;
            } catch (e) {
                console.warn('qrcodejs generation failed, falling back', e);
                generated = false;
            }
        }

        // If qrcodejs not available or failed, try dynamic load of 'qrcode' (toDataURL)
        if (!generated) {
            // check if QRCode.toDataURL available
            if (window.QRCode && typeof window.QRCode.toDataURL === 'function') {
                try {
                    QRCode.toDataURL(content, { width: 250 }, (err, url) => {
                        if (!err && url) setImgFromDataUrl(url);
                        else fallbackToApi();
                    });
                    generated = true;
                } catch (e) {
                    console.warn('qrcode.toDataURL failed', e);
                }
            } else {
                // Dynamically load 'qrcode' lib
                await new Promise((resolve) => {
                    const s = document.createElement('script');
                    s.src = 'https://cdn.jsdelivr.net/npm/qrcode@1.5.1/build/qrcode.min.js';
                    s.onload = () => resolve(true);
                    s.onerror = () => resolve(false);
                    document.head.appendChild(s);
                });

                if (window.QRCode && typeof window.QRCode.toDataURL === 'function') {
                    try {
                        QRCode.toDataURL(content, { width: 250 }, (err, url) => {
                            if (!err && url) setImgFromDataUrl(url);
                            else fallbackToApi();
                        });
                        generated = true;
                    } catch (e) {
                        console.warn('dynamic qrcode.toDataURL failed', e);
                    }
                }
            }
        }

        // Final fallback to remote API
        if (!generated) {
            fallbackToApi();
        }

        // Setup download button (guarded)
        const downloadBtn = document.getElementById('download-qr-btn');
        if (downloadBtn) {
            downloadBtn.onclick = () => {
                const img = qrDiv.querySelector('img');
                if (img && img.src) {
                    const a = document.createElement('a');
                    a.href = img.src;
                    a.download = `${product.article || 'product'}_${product.id}.png`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    return;
                }
                const canvas = qrDiv.querySelector('canvas');
                if (canvas) {
                    const url = canvas.toDataURL('image/png');
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${product.article || 'product'}_${product.id}.png`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                }
            };
        } else {
            console.warn('Download QR button not found');
        }

        modal.style.display = 'block';
    } catch (error) {
        console.error('Error generating QR:', error);
        alert('Ошибка при генерации QR');
    }
}

async function openScanQRModal() {
    await ensureQrModalExists();
    const modal = document.getElementById('scan-qr-modal');
    const result = document.getElementById('qr-scan-result');
    if (!modal || !result) {
        alert('QR модаль или контейнер результата не найдены. Обновите страницу.');
        return;
    }
    result.textContent = '';
    modal.style.display = 'block';
    startQrScanner();
}

function startQrScanner() {
    const qrRegionId = 'qr-reader';
    const resultDiv = document.getElementById('qr-scan-result');

    // stop previous if exists
    if (currentQrScanner) {
        currentQrScanner.stop().then(() => { currentQrScanner = null; document.getElementById('qr-scan-result').textContent = ''; }).catch(() => {});
    }

    Html5Qrcode.getCameras().then(cameras => {
        if (cameras && cameras.length) {
            const cameraId = cameras[0].id;
            currentQrScanner = new Html5Qrcode(qrRegionId);
            currentQrScanner.start(cameraId, { fps: 10, qrbox: 250 }, qrCodeMessage => {
                resultDiv.textContent = `Результат: ${qrCodeMessage}`;
                // handle content: if product:id
                if (qrCodeMessage.startsWith('product:')) {
                    const id = parseInt(qrCodeMessage.split(':')[1]);
                    if (!isNaN(id)) {
                        // stop scanner then open product
                        currentQrScanner.stop().then(() => { currentQrScanner = null; document.getElementById('scan-qr-modal').style.display = 'none'; openProductModal(id); }).catch(err => console.warn(err));
                    }
                } else {
                    // try to find product by article (part of scan)
                    // attempt to fetch by all products and match
                    fetch('/api/products', { headers: { 'Authorization': `Bearer ${token}` } })
                        .then(r => r.json())
                        .then(products => {
                            const matched = products.find(p => `${p.article}` === qrCodeMessage || `${p.article} - ${p.name}` === qrCodeMessage);
                            if (matched) {
                                currentQrScanner.stop().then(() => { currentQrScanner = null; document.getElementById('scan-qr-modal').style.display = 'none'; openProductModal(matched.id); }).catch(err => console.warn(err));
                            }
                        }).catch(err => console.warn('Error fetching products for QR match', err));
                }
            }, errorMessage => {
                // ignore scan errors
            }).catch(err => {
                console.error('Unable to start QR scanner', err);
                resultDiv.textContent = 'Ошибка доступа к камере';
            });

            // stop button
            document.getElementById('stop-qr-btn').onclick = () => {
                if (currentQrScanner) {
                    currentQrScanner.stop().then(() => { currentQrScanner = null; resultDiv.textContent = ''; document.getElementById('scan-qr-modal').style.display = 'none'; }).catch(err => console.warn(err));
                } else {
                    document.getElementById('scan-qr-modal').style.display = 'none';
                }
            };
        } else {
            document.getElementById('qr-scan-result').textContent = 'Камера не найдена';
        }
    }).catch(err => {
        console.error('Error enumerating cameras', err);
        document.getElementById('qr-scan-result').textContent = 'Ошибка доступа к камере';
    });
}

async function handleArrivalFormSubmit(event) {
    event.preventDefault();

    const operation = {
        productId: parseInt(document.getElementById('arrival-product').value),
        operationType: 'приход',
        quantity: parseFloat(document.getElementById('arrival-quantity').value),
        pricePerUnit: parseFloat(document.getElementById('arrival-price').value),
        documentNumber: document.getElementById('arrival-document-number').value || '',
        employee: document.getElementById('arrival-employee').value,
        comment: document.getElementById('arrival-comment').value || '',
        supplierId: parseInt(document.getElementById('arrival-supplier').value),
        reason: ''
    };

    try {
        const response = await fetch('/api/operations', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(operation)
        });

        if (response.ok) {
            alert('Приход товара выполнен успешно!');
            closeModal();
            loadOperations();
            loadProducts();
            loadDashboard();
        } else {
            const error = await response.text();
            alert('Ошибка: ' + error);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Ошибка выполнения операции');
    }
}

async function handleWriteoffFormSubmit(event) {
    event.preventDefault();

    const operation = {
        productId: parseInt(document.getElementById('writeoff-product').value),
        operationType: 'списание',
        quantity: parseFloat(document.getElementById('writeoff-quantity').value),
        pricePerUnit: null,
        documentNumber: document.getElementById('writeoff-document-number').value || '',
        employee: document.getElementById('writeoff-employee').value,
        comment: document.getElementById('writeoff-comment').value || '',
        supplierId: null,
        reason: document.getElementById('writeoff-reason').value
    };

    try {
        const response = await fetch('/api/operations', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(operation)
        });

        if (response.ok) {
            alert('Списание товара выполнено успешно!');
            closeModal();
            loadOperations();
            loadProducts();
            loadDashboard();
        } else {
            const error = await response.text();
            alert('Ошибка: ' + error);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Ошибка выполнения операции');
    }
}

async function handleInventoryFormSubmit(event) {
    event.preventDefault();

    const currentStock = parseFloat(document.getElementById('inventory-current').value);
    const actualStock = parseFloat(document.getElementById('inventory-actual').value);
    const difference = actualStock - currentStock;

    const operation = {
        productId: parseInt(document.getElementById('inventory-product').value),
        operationType: 'инвентаризация',
        quantity: actualStock,
        pricePerUnit: null,
        documentNumber: '',
        employee: document.getElementById('inventory-employee').value,
        comment: document.getElementById('inventory-comment').value || `Учетный: ${currentStock}, Фактический: ${actualStock}, Разница: ${difference > 0 ? '+' : ''}${difference}`,
        supplierId: null,
        reason: 'инвентаризация'
    };

    try {
        const response = await fetch('/api/operations', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(operation)
        });

        if (response.ok) {
            const result = difference > 0 ? '+' : '';
            alert(`Инвентаризация выполнена! Разница: ${result}${difference}`);
            closeModal();
            loadOperations();
            loadProducts();
            loadDashboard();
        } else {
            const error = await response.text();
            alert('Ошибка: ' + error);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Ошибка выполнения инвентаризации');
    }
}

async function generateAbcReport() {
    try {
        const response = await fetch('/api/reports/abc', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();

        const content = document.getElementById('report-content');
        content.innerHTML = `
            <h3>ABC-анализ</h3>
            <table>
                <thead>
                    <tr>
                        <th>Артикул</th>
                        <th>Название</th>
                        <th>Оборот</th>
                        <th>Накопительный %</th>
                        <th>Категория</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.map(item => `
                        <tr>
                            <td>${item.article}</td>
                            <td>${item.name}</td>
                            <td>${item.turnover.toFixed(2)}</td>
                            <td>${item.cumulativePercentage.toFixed(2)}%</td>
                            <td>${item.category}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        // Enable export and store report data for CSV export
        document.getElementById('export-buttons').style.display = 'block';
        window.currentReportData = data;
        window.currentReportType = 'abc';
    } catch (error) {
        console.error('Error generating ABC report:', error);
    }
}

async function generateMovementReport() {
    const defaultFrom = new Date(Date.now() - 30*24*60*60*1000).toISOString().split('T')[0];
    const defaultTo = new Date().toISOString().split('T')[0];

    const content = document.getElementById('report-content');
    content.innerHTML = `
        <h3>Движение товаров</h3>
        <div class="report-controls">
            <label>От: <input type="date" id="movement-from" value="${defaultFrom}"></label>
            <label>До: <input type="date" id="movement-to" value="${defaultTo}"></label>
            <label>Товар: <select id="movement-product"><option value="all">Все товары</option></select></label>
            <button id="movement-refresh">Обновить</button>
            <button id="movement-trend-btn" disabled>Показать тренд по товару</button>
        </div>
        <div style="margin-top:16px;">
            <canvas id="movementReportChart" style="width:100%;height:350px"></canvas>
        </div>
        <div style="margin-top:12px;">
            <canvas id="movementTrendChart" style="width:100%;height:250px"></canvas>
        </div>
        <div id="movement-table" style="margin-top:16px;"></div>
    `;

    document.getElementById('movement-refresh').addEventListener('click', async () => {
        const from = document.getElementById('movement-from').value;
        const to = document.getElementById('movement-to').value;
        await refreshMovementReport(from, to);
    });

    document.getElementById('movement-trend-btn').addEventListener('click', async () => {
        const productId = document.getElementById('movement-product').value;
        const from = document.getElementById('movement-from').value;
        const to = document.getElementById('movement-to').value;
        if (!productId || productId === 'all') return;
        await renderProductTrend(productId, from, to);
    });

    await loadProductsForReports();
    await refreshMovementReport(defaultFrom, defaultTo);
}

async function loadProductsForReports() {
    try {
        const response = await fetch('/api/products', { headers: { 'Authorization': `Bearer ${token}` } });
        if (!response.ok) return;
        const products = await response.json();
        const sel = document.getElementById('movement-product');
        sel.innerHTML = '<option value="all">Все товары</option>' + products.map(p => `<option value="${p.id}">${p.article} - ${p.name}</option>`).join('');
        sel.addEventListener('change', () => {
            document.getElementById('movement-trend-btn').disabled = sel.value === 'all';
        });
    } catch (error) {
        console.error('Error loading products for reports:', error);
    }
}

async function refreshMovementReport(from, to) {
    try {
        const response = await fetch(`/api/reports/movement?from=${from}&to=${to}`, { headers: { 'Authorization': `Bearer ${token}` } });
        if (!response.ok) { console.error('API error', response.status); return; }
        const data = await response.json();
        renderMovementBarChart(data);
        renderMovementTable(data, from, to);
        document.getElementById('export-buttons').style.display = 'block';
        window.currentReportData = data;
        window.currentReportType = 'movement';
    } catch (error) {
        console.error('Error refreshing movement report:', error);
    }
}

function renderMovementTable(data, from, to) {
    const table = document.getElementById('movement-table');
    table.innerHTML = `
        <h4>Таблица (итоги: ${from} — ${to})</h4>
        <table>
            <thead>
                <tr><th>Артикул</th><th>Название</th><th>Приход</th><th>Расход</th><th>Чистое движение</th></tr>
            </thead>
            <tbody>
                ${data.map(item => `
                    <tr>
                        <td>${item.article}</td>
                        <td>${item.name}</td>
                        <td>${item.incoming}</td>
                        <td>${item.outgoing}</td>
                        <td>${item.netMovement}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function renderMovementBarChart(data) {
    const canvas = document.getElementById('movementReportChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const labels = data.map(d => d.article);
    const incoming = data.map(d => d.incoming);
    const outgoing = data.map(d => d.outgoing);

    if (window.movementReportChart && typeof window.movementReportChart.destroy === 'function') window.movementReportChart.destroy();

    window.movementReportChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                { label: 'Приход', data: incoming, backgroundColor: 'rgba(75,192,192,0.6)', borderColor: 'rgba(75,192,192,1)', borderWidth: 1 },
                { label: 'Расход', data: outgoing, backgroundColor: 'rgba(255,99,132,0.6)', borderColor: 'rgba(255,99,132,1)', borderWidth: 1 }
            ]
        },
        options: {
            responsive: true,
            scales: {
                x: { stacked: false, ticks: { maxRotation: 45, minRotation: 0 } },
                y: { beginAtZero: true }
            },
            plugins: { legend: { display: true } }
        }
    });
}

async function renderProductTrend(productId, from, to) {
    try {
        const response = await fetch(`/api/reports/movement/product/${productId}?from=${from}&to=${to}`, { headers: { 'Authorization': `Bearer ${token}` } });
        if (!response.ok) { console.error('API error', response.status); return; }
        const data = await response.json();
        const canvas = document.getElementById('movementTrendChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const labels = data.map(d => new Date(d.date).toLocaleDateString());
        const incoming = data.map(d => d.incoming);
        const outgoing = data.map(d => d.outgoing);

        if (window.movementTrendChart && typeof window.movementTrendChart.destroy === 'function') window.movementTrendChart.destroy();

        window.movementTrendChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    { label: 'Приход', data: incoming, fill: false, borderColor: 'rgba(75,192,192,1)', backgroundColor: 'rgba(75,192,192,0.4)' },
                    { label: 'Расход', data: outgoing, fill: false, borderColor: 'rgba(255,99,132,1)', backgroundColor: 'rgba(255,99,132,0.4)' }
                ]
            },
            options: { responsive: true, scales: { y: { beginAtZero: true } }, plugins: { legend: { display: true } } }
        });
    } catch (error) {
        console.error('Error rendering product trend:', error);
    }
}

async function generateTurnoverReport() {
    try {
        const response = await fetch('/api/reports/turnover', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();

        const content = document.getElementById('report-content');
        content.innerHTML = `
            <h3>Оборотно-сальдовая ведомость</h3>
            <table>
                <thead>
                    <tr>
                        <th>Артикул</th>
                        <th>Название</th>
                        <th>Начальный остаток</th>
                        <th>Приход</th>
                        <th>Расход</th>
                        <th>Конечный остаток</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.map(item => `
                        <tr>
                            <td>${item.article}</td>
                            <td>${item.name}</td>
                            <td>${item.openingStock}</td>
                            <td>${item.incoming}</td>
                            <td>${item.outgoing}</td>
                            <td>${item.closingStock}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        // Enable export and store report data for CSV export
        document.getElementById('export-buttons').style.display = 'block';
        window.currentReportData = data;
        window.currentReportType = 'turnover';
    } catch (error) {
        console.error('Error generating turnover report:', error);
    }
}

// Supplier functions
async function loadSuppliers() {
    try {
        const response = await fetch('/api/suppliers', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const suppliers = await response.json();

        const tbody = document.querySelector('#suppliers-table tbody');
        tbody.innerHTML = suppliers.map(s => `
            <tr>
                <td>${s.name}</td>
                <td>${s.phone || ''}</td>
                <td>${s.email || ''}</td>
                <td>${s.address || ''}</td>
                <td>
                    <button onclick="editSupplier(${s.id})">Редактировать</button>
                    <button onclick="deleteSupplier(${s.id})" ${currentUser.role !== 'admin' ? 'disabled' : ''}>Удалить</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading suppliers:', error);
    }
}

function openSupplierModal(supplierId = null) {
    const modal = document.getElementById('supplier-modal');
    const form = document.getElementById('supplier-form');
    const title = document.getElementById('supplier-modal-title');

    if (supplierId) {
        title.textContent = 'Редактировать поставщика';
        // Load supplier data
        fetch(`/api/suppliers/${supplierId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
        .then(response => response.json())
        .then(supplier => {
            document.getElementById('supplier-id').value = supplier.id;
            document.getElementById('supplier-name').value = supplier.name;
            document.getElementById('supplier-phone').value = supplier.phone || '';
            document.getElementById('supplier-email').value = supplier.email || '';
            document.getElementById('supplier-address').value = supplier.address || '';
        });
    } else {
        title.textContent = 'Добавить поставщика';
        form.reset();
    }

    modal.style.display = 'block';
}

async function handleSupplierFormSubmit(event) {
    event.preventDefault();

    const supplier = {
        id: parseInt(document.getElementById('supplier-id').value) || 0,
        name: document.getElementById('supplier-name').value,
        phone: document.getElementById('supplier-phone').value,
        email: document.getElementById('supplier-email').value,
        address: document.getElementById('supplier-address').value
    };

    const method = supplier.id ? 'PUT' : 'POST';
    const url = supplier.id ? `/api/suppliers/${supplier.id}` : '/api/suppliers';

    try {
        const response = await fetch(url, {
            method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(supplier)
        });

        if (response.ok) {
            closeModal();
            loadSuppliers();
        } else {
            alert('Ошибка сохранения поставщика');
        }
    } catch (error) {
        console.error('Error saving supplier:', error);
    }
}

async function deleteSupplier(id) {
    if (confirm('Вы уверены, что хотите удалить этого поставщика?')) {
        try {
            const response = await fetch(`/api/suppliers/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                loadSuppliers();
            } else {
                alert('Ошибка удаления поставщика');
            }
        } catch (error) {
            console.error('Error deleting supplier:', error);
        }
    }
}

function exportToCSV() {
    if (!window.currentReportData || !window.currentReportType) return;

    // Helper to escape CSV fields
    function esc(v) {
        if (v === null || v === undefined) return '';
        const s = String(v);
        return '"' + s.replace(/"/g, '""') + '"';
    }

    let csvRows = [];

    if (window.currentReportType === 'movement') {
        csvRows.push(['Артикул','Название','Приход','Расход','Чистое движение']);
        window.currentReportData.forEach(item => {
            csvRows.push([item.article, item.name, item.incoming, item.outgoing, item.netMovement]);
        });
    } else if (window.currentReportType === 'abc') {
        csvRows.push(['Артикул','Название','Оборот','Накопительный %','Категория']);
        window.currentReportData.forEach(item => {
            csvRows.push([item.article, item.name, item.turnover, item.cumulativePercentage, item.category]);
        });
    } else if (window.currentReportType === 'turnover') {
        csvRows.push(['Артикул','Название','Начальный остаток','Приход','Расход','Конечный остаток']);
        window.currentReportData.forEach(item => {
            csvRows.push([item.article, item.name, item.openingStock, item.incoming, item.outgoing, item.closingStock]);
        });
    } else {
        alert('Неведомый тип отчета для экспорта');
        return;
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(r => r.map(esc).join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `report_${window.currentReportType}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

document.getElementById('logout-btn').addEventListener('click', function() {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('role');
    token = null;
    currentUser = null;
    showLogin();
});
