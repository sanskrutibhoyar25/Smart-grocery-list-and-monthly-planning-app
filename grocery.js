/**
 * Grocery List Module - Complete Version
 * Manages grocery list and smart suggestions
 */

let groceryItems = [];
let currentTab = 'pending';

// Load grocery list
async function loadGroceryList() {
    const container = document.getElementById('groceryListContainer');
    if (!container) return;
    
    container.innerHTML = '<div class="loading-spinner"></div>';
    
    try {
        const data = await groceryAPI.getAll(currentTab);
        groceryItems = data.items || [];
        renderGroceryList();
    } catch (error) {
        console.error('Error loading grocery list:', error);
        container.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-circle"></i><p>Failed to load grocery list</p></div>';
    }
}

// Render grocery list
function renderGroceryList() {
    const container = document.getElementById('groceryListContainer');
    
    if (groceryItems.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-shopping-cart"></i>
                <h4>Your grocery list is empty</h4>
                <p>Add items manually or check smart suggestions below</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = groceryItems.map(item => `
        <div class="grocery-item card" style="display: flex; justify-content: space-between; align-items: center; padding: 15px; margin-bottom: 10px;">
            <div class="grocery-item-info">
                <h4 style="margin: 0;">${escapeHtml(item.item_name)}</h4>
                <span class="badge badge-info" style="margin-top: 5px;">${escapeHtml(item.category)}</span>
            </div>
            <div class="grocery-item-actions">
                ${currentTab === 'pending' ? `
                    <button class="btn-sm btn-success" onclick="markPurchased(${item.id})" style="margin-right: 8px;">
                        <i class="fas fa-check"></i> Purchased
                    </button>
                ` : `
                    <span class="badge badge-success">Purchased</span>
                `}
                <button class="btn-sm btn-danger" onclick="deleteGroceryItem(${item.id})">
                    <i class="fas fa-trash"></i> Delete
                </button>
            </div>
        </div>
    `).join('');
}

// Add manual item to grocery list
window.addManualItem = async function() {
    const itemName = document.getElementById('manualItemName').value;
    const category = document.getElementById('manualCategory').value;
    
    if (!itemName || !category) {
        showToast('Please enter item name and select category', 'error');
        return;
    }
    
    try {
        await groceryAPI.add({ item_name: itemName, category: category });
        showToast(`${itemName} added to grocery list`, 'success');
        document.getElementById('manualItemName').value = '';
        loadGroceryList();
        loadSuggestions();
    } catch (error) {
        if (error.message && error.message.includes('already in grocery list')) {
            showToast('Item already in your grocery list', 'warning');
        } else {
            showToast('Failed to add item', 'error');
        }
    }
};

// Mark item as purchased
window.markPurchased = async function(id) {
    const price = prompt('Enter price paid (optional):', '0');
    const priceValue = parseFloat(price) || 0;
    
    try {
        await groceryAPI.markPurchased(id, priceValue);
        showToast('Item marked as purchased', 'success');
        loadGroceryList();
        loadSuggestions();
    } catch (error) {
        showToast('Failed to update item', 'error');
    }
};

// Delete grocery item
window.deleteGroceryItem = async function(id) {
    if (confirm('Remove this item from grocery list?')) {
        try {
            await groceryAPI.delete(id);
            showToast('Item removed', 'success');
            loadGroceryList();
            loadSuggestions();
        } catch (error) {
            showToast('Failed to delete item', 'error');
        }
    }
};

// Load smart suggestions
async function loadSuggestions() {
    const container = document.getElementById('suggestionsContainer');
    if (!container) return;
    
    container.innerHTML = '<div class="loading-spinner"></div>';
    
    try {
        const data = await groceryAPI.getSuggestions();
        const suggestions = data.suggestions || [];
        
        if (suggestions.length === 0) {
            container.innerHTML = '<p class="empty-state">No suggestions at this time. Your pantry looks good!</p>';
            return;
        }
        
        container.innerHTML = suggestions.map(suggestion => `
            <div class="suggestion-item" style="display: flex; justify-content: space-between; align-items: center; padding: 12px; margin-bottom: 8px; background: rgba(99, 102, 241, 0.08); border-radius: 10px;">
                <div>
                    <strong>${escapeHtml(suggestion.item_name)}</strong>
                    <span class="badge ${suggestion.priority === 'high' ? 'badge-danger' : 'badge-info'}" style="margin-left: 8px;">${suggestion.priority}</span>
                    <p class="suggestion-reason" style="font-size: 12px; color: var(--gray); margin-top: 4px;">${suggestion.reason}</p>
                </div>
                <button class="btn-sm btn-primary" onclick="addSuggestionToGrocery('${escapeHtml(suggestion.item_name)}', '${escapeHtml(suggestion.category)}')">
                    <i class="fas fa-plus"></i> Add
                </button>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Error loading suggestions:', error);
        container.innerHTML = '<p class="empty-state">Failed to load suggestions</p>';
    }
}

// Add suggestion to grocery list
window.addSuggestionToGrocery = async function(itemName, category) {
    try {
        await groceryAPI.add({ item_name: itemName, category: category });
        showToast(`${itemName} added to grocery list`, 'success');
        loadGroceryList();
        loadSuggestions();
    } catch (error) {
        if (error.message && error.message.includes('already in grocery list')) {
            showToast('Item already in your grocery list', 'warning');
        } else {
            showToast('Failed to add item', 'error');
        }
    }
};

// Switch between pending and purchased tabs
window.switchTab = function(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    const activeBtn = document.querySelector(`[data-tab="${tab}"]`);
    if (activeBtn) activeBtn.classList.add('active');
    loadGroceryList();
};

// Load categories for dropdown
async function loadCategories() {
    try {
        const categories = await categoriesAPI.getAll();
        const select = document.getElementById('manualCategory');
        if (select && categories.categories) {
            select.innerHTML = categories.categories.map(cat => `<option value="${cat}">${cat}</option>`).join('');
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

// Initialize grocery page
document.addEventListener('DOMContentLoaded', () => {
    // Check authentication
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = 'index.html';
        return;
    }
    
    loadCategories();
    loadGroceryList();
    loadSuggestions();
});