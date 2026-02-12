// ==================== SUPPLIERS.JS ====================
// Supplier management functions

// Load and display suppliers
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

// Open supplier modal for create/edit
function openSupplierModal(supplierId = null) {
    const modal = document.getElementById('supplier-modal');
    const form = document.getElementById('supplier-form');
    const title = document.getElementById('supplier-modal-title');

    if (supplierId) {
        title.textContent = 'Редактировать поставщика';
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

// Edit supplier (backward compatible wrapper)
function editSupplier(supplierId) {
    openSupplierModal(supplierId);
}

// Handle supplier form submission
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

// Delete supplier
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
