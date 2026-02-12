// ==================== UI.JS ====================
// Common UI functions and page navigation

// Show/hide role hint near target element
function showRoleHint(e) {
    try {
        e.stopPropagation();
        e.preventDefault();
    } catch { }

    const message = 'Только администраторы могут выполнять это действие';
    const hint = document.createElement('div');
    hint.className = 'role-hint';
    hint.textContent = message;

    document.body.appendChild(hint);

    let rect;
    if (e.target && e.target.getBoundingClientRect) rect = e.target.getBoundingClientRect();
    else rect = { left: window.innerWidth/2, top: window.innerHeight/2, width: 0, height: 0 };

    const left = Math.min(Math.max(rect.left + (rect.width/2) - 60, 8), window.innerWidth - 140);
    const top = Math.max(rect.top - 44, 8);
    hint.style.left = left + 'px';
    hint.style.top = top + 'px';

    setTimeout(() => {
        hint.classList.add('visible');
    }, 10);

    setTimeout(() => {
        hint.classList.remove('visible');
        setTimeout(() => hint.remove(), 350);
    }, 3000);
}

// Navigate to different page/tab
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

// Close all open modals
let currentQrScanner = null;

function closeModal() {
    document.getElementById('product-modal').style.display = 'none';
    document.getElementById('arrival-modal').style.display = 'none';
    document.getElementById('writeoff-modal').style.display = 'none';
    document.getElementById('inventory-modal').style.display = 'none';
    document.getElementById('transfer-modal').style.display = 'none';
    document.getElementById('supplier-modal').style.display = 'none';
    document.getElementById('product-qr-modal').style.display = 'none';
    document.getElementById('scan-qr-modal').style.display = 'none';
    document.getElementById('product-form').reset();
    document.getElementById('arrival-form').reset();
    document.getElementById('writeoff-form').reset();
    document.getElementById('inventory-form').reset();
    document.getElementById('transfer-form').reset();

    // Stop QR scanner if running
    try {
        if (currentQrScanner) {
            currentQrScanner.stop().then(() => { 
                currentQrScanner = null; 
                document.getElementById('qr-scan-result').textContent = ''; 
            }).catch(err => console.warn('Error stopping scanner:', err));
        }
    } catch (e) {
        console.warn('QR stop error', e);
    }
}

// Handle window resize with debounce for re-rendering
let _resizeTimeout;
window.addEventListener('resize', () => {
    clearTimeout(_resizeTimeout);
    _resizeTimeout = setTimeout(() => {
        const productsPage = document.getElementById('products');
        if (productsPage && productsPage.style.display !== 'none') {
            loadProducts();
        }
    }, 220);
});
