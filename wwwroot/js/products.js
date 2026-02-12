// ==================== PRODUCTS.JS ====================
// Product management functions

// Load and display products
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
            return;
        }
        
        const products = await response.json();
        const table = document.getElementById('products-table');
        const tbody = table ? table.querySelector('tbody') : null;
        const cardsContainer = document.getElementById('products-cards');

        // Render table rows
        const tableRows = products.map(p => `
            <tr>
                <td>${p.article}</td>
                <td>${p.name}</td>
                <td>${p.category}</td>
                <td class="${p.currentStock < p.minStock ? 'low-stock' : ''}">${p.currentStock}</td>
                <td>${p.minStock}</td>
                <td>${p.purchasePrice}</td>
                <td>${p.retailPrice}</td>
                <td>
                    <button onclick="deleteProduct(${p.id})" ${currentUser.role !== 'admin' ? 'disabled aria-disabled="true" title="Только администраторы могут выполнять это действие"' : ''}>Удалить</button>
                    ${currentUser.role !== 'admin' ? '<button class="hint-btn" onclick="showRoleHint(event)" aria-label="Информация">i</button>' : ''}
                    <button onclick="openProductQR(${p.id})">QR</button>
                    <button onclick="printLabel(${p.id})">Этикетка</button>
                </td>
            </tr>
        `).join('');

        if (tbody) tbody.innerHTML = tableRows;

        // Render card view for mobile
        if (cardsContainer) {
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
                        <button onclick="printLabel(${p.id})">Этикетка</button>
                        <button onclick="deleteProduct(${p.id})" ${currentUser.role !== 'admin' ? 'disabled aria-disabled="true" title="Только администраторы могут выполнять это действие"' : ''}>Удалить</button>
                        ${currentUser.role !== 'admin' ? '<button class="hint-btn" onclick="showRoleHint(event)" aria-label="Информация">i</button>' : ''}
                    </div>
                </div>
            `).join('');
        }

        // Populate category filter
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

// Open product modal for create/edit
function openProductModal(productId = null) {
    const modal = document.getElementById('product-modal');
    const form = document.getElementById('product-form');
    const title = document.getElementById('product-modal-title');

    if (productId) {
        title.textContent = 'Редактировать товар';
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

// Edit product (backward compatible wrapper)
function editProduct(productId) {
    openProductModal(productId);
}

// Handle product form submission
async function handleProductFormSubmit(event) {
    event.preventDefault();
    console.log('Product form submitted');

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
        article,
        name,
        category,
        unit,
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
            const message = product.id ? 'Товар обновлен!' : 'Товар добавлен!';
            alert(message);
            
            closeModal();
            showPage('products');
            await loadProducts();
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

// Delete product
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
