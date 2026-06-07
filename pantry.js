/**
 * Pantry Management Module - Complete Version
 * Handles CRUD operations for pantry items
 */

let currentPantryItems = [];
let currentCategory = 'all';
let currentSearch = '';

// Load categories for filter
async function loadCategories() {
    try {
        const categories = await categoriesAPI.getAll();
        const filterSelect = document.getElementById('categoryFilter');
        const modalCategory = document.getElementById('itemCategory');
        
        if (filterSelect && categories.categories) {
            filterSelect.innerHTML = '<option value="all">All Categories</option>' +
                categories.categories.map(cat => `<option value="${cat}">${cat}</option>`).join('');
        }
        
        if (modalCategory && categories.categories) {
            modalCategory.innerHTML = categories.categories.map(cat => `<option value="${cat}">${cat}</option>`).join('');
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

// Load pantry items
async function loadPantryItems() {
    const tableBody = document.getElementById('pantryTableBody');
    if (!tableBody) return;
    
    tableBody.innerHTML = '<tr><td colspan="6"><div class="loading-spinner"></div></td></tr>';
    
    try {
        const data = await pantryAPI.getAll(currentCategory, currentSearch);
        currentPantryItems = data.items || [];
        renderPantryTable();
    } catch (error) {
        console.error('Error loading pantry:', error);
        tableBody.innerHTML = '<tr><td colspan="6">Failed to load pantry items. Please make sure the backend is running.</td></tr>';
        showToast('Failed to load pantry items', 'error');
    }
}

// Render pantry table
function renderPantryTable() {
    const tableBody = document.getElementById('pantryTableBody');
    
    if (currentPantryItems.length === 0) {
        tableBody.innerHTML = `
            <tr><td colspan="6">
                <div class="empty-state">
                    <i class="fas fa-box-open"></i>
                    <p>No items in pantry</p>
                    <button class="btn-primary" onclick="openAddModal()">Add Your First Item</button>
                </div>
            </td></tr>
        `;
        return;
    }
    
    tableBody.innerHTML = currentPantryItems.map(item => {
        const expiryStatus = getExpiryStatusClass(item.expiry_date);
        const expiryText = getRelativeTime(item.expiry_date);
        
        return `
            <tr>
                <td><strong>${escapeHtml(item.item_name)}</strong></td>
                <td><span class="badge badge-info">${escapeHtml(item.category)}</span></td>
                <td>${item.quantity} ${item.unit}</td>
                <td>${item.minimum_stock} ${item.unit}</td>
                <td class="expiry-cell ${expiryStatus}">
                    <i class="fas ${expiryStatus === 'danger' ? 'fa-exclamation-circle' : expiryStatus === 'warning' ? 'fa-clock' : 'fa-check-circle'}"></i>
                    ${expiryText}
                </td>
                <td>
                    <button class="btn-sm" onclick="openEditModal(${item.id})" title="Edit">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-sm" onclick="updateStockPrompt(${item.id}, ${item.quantity})" title="Update Stock">
                        <i class="fas fa-plus-circle"></i>
                    </button>
                    <button class="btn-sm btn-danger" onclick="deleteItem(${item.id}, '${escapeHtml(item.item_name)}')" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

// Open add modal
window.openAddModal = function() {
    document.getElementById('modalTitle').textContent = 'Add Pantry Item';
    document.getElementById('itemId').value = '';
    document.getElementById('itemForm').reset();
    document.getElementById('expiryDate').value = '';
    document.getElementById('addEditModal').classList.add('active');
};

// Open edit modal
window.openEditModal = function(id) {
    const item = currentPantryItems.find(i => i.id === id);
    if (!item) return;
    
    document.getElementById('modalTitle').textContent = 'Edit Pantry Item';
    document.getElementById('itemId').value = item.id;
    document.getElementById('itemName').value = item.item_name;
    document.getElementById('itemCategory').value = item.category;
    document.getElementById('itemQuantity').value = item.quantity;
    document.getElementById('itemUnit').value = item.unit;
    document.getElementById('minStock').value = item.minimum_stock;
    document.getElementById('expiryDate').value = item.expiry_date || '';
    
    document.getElementById('addEditModal').classList.add('active');
};

// Update stock prompt
window.updateStockPrompt = async function(id, currentQuantity) {
    const newQuantity = prompt('Enter new quantity:', currentQuantity);
    if (newQuantity !== null && !isNaN(parseFloat(newQuantity))) {
        try {
            await pantryAPI.updateStock(id, parseFloat(newQuantity));
            showToast('Stock updated successfully', 'success');
            loadPantryItems();
        } catch (error) {
            showToast('Failed to update stock', 'error');
        }
    }
};

// Save item (add or update)
window.saveItem = async function() {
    const id = document.getElementById('itemId').value;
    const itemData = {
        item_name: document.getElementById('itemName').value,
        category: document.getElementById('itemCategory').value,
        quantity: parseFloat(document.getElementById('itemQuantity').value),
        unit: document.getElementById('itemUnit').value,
        minimum_stock: parseFloat(document.getElementById('minStock').value) || 0,
        expiry_date: document.getElementById('expiryDate').value || null
    };
    
    // Validation
    if (!itemData.item_name) {
        showToast('Please enter item name', 'error');
        return;
    }
    if (!itemData.category) {
        showToast('Please select a category', 'error');
        return;
    }
    if (isNaN(itemData.quantity) || itemData.quantity <= 0) {
        showToast('Please enter a valid quantity', 'error');
        return;
    }
    if (!itemData.unit) {
        showToast('Please select a unit', 'error');
        return;
    }
    
    try {
        if (id) {
            await pantryAPI.update(id, itemData);
            showToast('Item updated successfully', 'success');
        } else {
            await pantryAPI.add(itemData);
            showToast('Item added successfully', 'success');
        }
        
        closeModal();
        loadPantryItems();
    } catch (error) {
        console.error('Save error:', error);
        showToast('Failed to save item', 'error');
    }
};

// Delete item
window.deleteItem = async function(id, itemName) {
    if (confirm(`Are you sure you want to delete "${itemName}"?`)) {
        try {
            await pantryAPI.delete(id);
            showToast('Item deleted successfully', 'success');
            loadPantryItems();
        } catch (error) {
            showToast('Failed to delete item', 'error');
        }
    }
};

// Filter and search handlers
window.handleCategoryFilter = function() {
    currentCategory = document.getElementById('categoryFilter').value;
    loadPantryItems();
};

window.handleSearch = function() {
    currentSearch = document.getElementById('searchInput').value;
    loadPantryItems();
};

// Close modal
window.closeModal = function() {
    document.getElementById('addEditModal').classList.remove('active');
};

// Initialize pantry page
document.addEventListener('DOMContentLoaded', () => {
    // Check authentication
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = 'index.html';
        return;
    }
    
    loadCategories();
    loadPantryItems();
    
    // Close modal when clicking outside
    const modal = document.getElementById('addEditModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeModal();
            }
        });
    }
    
    // Debounced search
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', debounce(handleSearch, 300));
    }
});