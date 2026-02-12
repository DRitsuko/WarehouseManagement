// ==================== UTILS.JS ====================
// Utility functions and helpers

// Simple helper to escape HTML content
function escapeHtml(unsafe) {
    return String(unsafe || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Mobile detection
function isMobile() {
    return window.matchMedia('(max-width: 600px)').matches;
}

// Load products for select dropdowns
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

// Load suppliers for select dropdowns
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

// Update inventory current stock when product selected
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

// Ensure jsPDF is loaded (UMD) - returns true when available
async function ensurePdfLibExists() {
    if (window.jspdf && window.jspdf.jsPDF) return true;
    return new Promise(resolve => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
        s.onload = () => resolve(true);
        s.onerror = () => resolve(false);
        document.head.appendChild(s);
    });
}

// Ensure html2canvas is loaded
async function ensureHtml2Canvas() {
    if (typeof html2canvas !== 'undefined') return true;
    return new Promise(resolve => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
        s.onload = () => resolve(true);
        s.onerror = () => resolve(false);
        document.head.appendChild(s);
    });
}
