// ==================== OPERATIONS.JS ====================
// Warehouse operations (arrival, write-off, inventory, transfer) functions

// Load warehouses for select dropdowns
async function loadWarehouses() {
    try {
        const response = await fetch('/api/warehouses', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const warehouses = await response.json();
        return warehouses;
    } catch (error) {
        console.error('Error loading warehouses:', error);
        return [];
    }
}

// Populate warehouse dropdown
async function populateWarehouseSelect(selectId) {
    const warehouses = await loadWarehouses();
    const select = document.getElementById(selectId);
    if (!select) return;
    
    const currentValue = select.value;
    select.innerHTML = '<option value="">-- Выберите склад --</option>';
    warehouses.forEach(w => {
        const option = document.createElement('option');
        option.value = w.id;
        option.textContent = w.name;
        select.appendChild(option);
    });
    if (currentValue) select.value = currentValue;
}

// Load and display operations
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

// Open arrival modal
function openArrivalModal() {
    const modal = document.getElementById('arrival-modal');
    document.getElementById('arrival-form').reset();
    
    loadProductsForSelect('arrival-product');
    loadSuppliersForSelect('arrival-supplier');
    populateWarehouseSelect('arrival-warehouse');
    
    modal.style.display = 'block';
}

// Open write-off modal
function openWriteOffModal() {
    const modal = document.getElementById('writeoff-modal');
    document.getElementById('writeoff-form').reset();
    
    loadProductsForSelect('writeoff-product');
    populateWarehouseSelect('writeoff-warehouse');
    
    modal.style.display = 'block';
}

// Open inventory modal
function openInventoryModal() {
    const modal = document.getElementById('inventory-modal');
    document.getElementById('inventory-form').reset();
    
    loadProductsForSelect('inventory-product');
    populateWarehouseSelect('inventory-warehouse');
    document.getElementById('inventory-product').addEventListener('change', updateInventoryCurrent);
    
    modal.style.display = 'block';
}

// Open transfer modal
function openTransferModal() {
    const modal = document.getElementById('transfer-modal');
    document.getElementById('transfer-form').reset();
    
    loadProductsForSelect('transfer-product');
    populateWarehouseSelect('transfer-source-warehouse');
    populateWarehouseSelect('transfer-destination-warehouse');
    
    modal.style.display = 'block';
}

// Handle arrival form submission
async function handleArrivalFormSubmit(event) {
    event.preventDefault();

    const operation = {
        productId: parseInt(document.getElementById('arrival-product').value),
        warehouseId: parseInt(document.getElementById('arrival-warehouse').value),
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

// Handle write-off form submission
async function handleWriteoffFormSubmit(event) {
    event.preventDefault();

    const operation = {
        productId: parseInt(document.getElementById('writeoff-product').value),
        warehouseId: parseInt(document.getElementById('writeoff-warehouse').value),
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

// Handle inventory form submission
async function handleInventoryFormSubmit(event) {
    event.preventDefault();

    const currentStock = parseFloat(document.getElementById('inventory-current').value);
    const actualStock = parseFloat(document.getElementById('inventory-actual').value);
    const difference = actualStock - currentStock;

    const operation = {
        productId: parseInt(document.getElementById('inventory-product').value),
        warehouseId: parseInt(document.getElementById('inventory-warehouse').value),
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

// Handle transfer form submission
async function handleTransferFormSubmit(event) {
    event.preventDefault();

    const sourceWarehouseId = parseInt(document.getElementById('transfer-source-warehouse').value);
    const destWarehouseId = parseInt(document.getElementById('transfer-destination-warehouse').value);
    
    if (sourceWarehouseId === destWarehouseId) {
        alert('Склад отправления и назначения должны быть различные!');
        return;
    }

    const operation = {
        productId: parseInt(document.getElementById('transfer-product').value),
        warehouseId: sourceWarehouseId,
        destinationWarehouseId: destWarehouseId,
        operationType: 'перемещение',
        quantity: parseFloat(document.getElementById('transfer-quantity').value),
        pricePerUnit: null,
        documentNumber: '',
        employee: document.getElementById('transfer-employee').value,
        comment: document.getElementById('transfer-comment').value || '',
        supplierId: null,
        reason: 'перемещение'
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
            alert('Перемещение товара выполнено успешно!');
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
        alert('Ошибка выполнения перемещения');
    }
}
