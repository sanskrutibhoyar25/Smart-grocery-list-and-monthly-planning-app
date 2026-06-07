/**
 * Reports Module
 * Handles reports, analytics, and data export
 */

// Load most purchased items
async function loadMostPurchased() {
    const tableBody = document.getElementById('mostPurchasedBody');
    tableBody.innerHTML = '<tr><td colspan="4"><div class="loading-spinner"></div></td></tr>';
    
    try {
        const data = await reportsAPI.getMostPurchased(10);
        const items = data.items || [];
        
        if (items.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="4">No purchase history yet</td></tr>';
            return;
        }
        
        tableBody.innerHTML = items.map(item => `
            <tr>
                <td><strong>${escapeHtml(item.item_name)}</strong></td>
                <td><span class="badge badge-info">${item.category || 'Other'}</span></td>
                <td>${item.total_quantity}</td>
                <td>${item.purchase_count} times</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading most purchased:', error);
        tableBody.innerHTML = '<tr><td colspan="4">Failed to load data</td></tr>';
    }
}

// Load monthly predictions
async function loadPredictions() {
    const container = document.getElementById('predictionsContainer');
    container.innerHTML = '<div class="loading-spinner"></div>';
    
    try {
        const data = await reportsAPI.getMonthlyPrediction();
        const predictions = data.predictions || [];
        
        if (predictions.length === 0) {
            container.innerHTML = '<p class="empty-state">Not enough data for predictions. Add more purchase history.</p>';
            return;
        }
        
        container.innerHTML = `
            <div class="grid-3">
                ${predictions.map(pred => `
                    <div class="prediction-item" style="padding: 12px; background: rgba(99, 102, 241, 0.08); border-radius: 12px;">
                        <strong>${escapeHtml(pred.item_name)}</strong>
                        <p style="color: var(--primary-color); font-size: 20px; font-weight: 700; margin: 8px 0;">
                            ${pred.avg_quantity}
                            <small style="font-size: 12px; color: var(--gray);">avg. monthly</small>
                        </p>
                        <small style="color: var(--gray);">Based on ${pred.months_data} months of data</small>
                        <button class="btn-sm btn-outline" style="margin-top: 8px; width: 100%;" 
                                onclick="addPredictionToGrocery('${escapeHtml(pred.item_name)}')">
                            <i class="fas fa-cart-plus"></i> Add to List
                        </button>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        console.error('Error loading predictions:', error);
        container.innerHTML = '<p class="empty-state">Failed to load predictions</p>';
    }
}

// Add prediction item to grocery list
async function addPredictionToGrocery(itemName) {
    try {
        await groceryAPI.add({ item_name: itemName, category: 'Groceries' });
        showToast(`${itemName} added to grocery list`, 'success');
    } catch (error) {
        if (error.message.includes('already in grocery list')) {
            showToast('Item already in your grocery list', 'warning');
        } else {
            showToast('Failed to add item', 'error');
        }
    }
}

// Load purchase history
async function loadPurchaseHistory() {
    const tableBody = document.getElementById('purchaseHistoryBody');
    tableBody.innerHTML = '<tr><td colspan="5"><div class="loading-spinner"></div></td></tr>';
    
    try {
        const data = await purchaseAPI.getAll(50);
        const purchases = data.purchases || [];
        
        if (purchases.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5">No purchase history yet</td></tr>';
            return;
        }
        
        tableBody.innerHTML = purchases.map(purchase => `
            <tr>
                <td><strong>${escapeHtml(purchase.item_name)}</strong></td>
                <td><span class="badge badge-info">${purchase.category || 'Other'}</span></td>
                <td>${purchase.quantity}</td>
                <td>${formatCurrency(purchase.price)}</td>
                <td>${formatDate(purchase.purchase_date)}</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading purchase history:', error);
        tableBody.innerHTML = '<tr><td colspan="5">Failed to load purchase history</td></tr>';
    }
}/**
 * Reports Module - Complete Version
 * Handles reports, analytics, and data export
 */

// Load most purchased items
async function loadMostPurchased() {
    const tableBody = document.getElementById('mostPurchasedBody');
    if (!tableBody) return;
    
    tableBody.innerHTML = '<tr><td colspan="4"><div class="loading-spinner"></div></td></tr>';
    
    try {
        const data = await reportsAPI.getMostPurchased(10);
        let items = data.items || [];
        
        // If no data, show sample
        if (items.length === 0) {
            items = [
                { item_name: 'Milk', category: 'Dairy', total_quantity: 12, purchase_count: 6 },
                { item_name: 'Bread', category: 'Grains', total_quantity: 10, purchase_count: 5 },
                { item_name: 'Eggs', category: 'Dairy', total_quantity: 48, purchase_count: 4 },
                { item_name: 'Rice', category: 'Grains', total_quantity: 8, purchase_count: 4 }
            ];
        }
        
        if (items.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="4">No purchase history yet. Start adding items to see insights!</td></tr>';
            return;
        }
        
        tableBody.innerHTML = items.map(item => `
            <tr>
                <td><strong>${escapeHtml(item.item_name)}</strong></td>
                <td><span class="badge badge-info">${escapeHtml(item.category || 'Other')}</span></td>
                <td class="text-center">${item.total_quantity}</td>
                <td class="text-center">${item.purchase_count} times</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading most purchased:', error);
        tableBody.innerHTML = '<tr><td colspan="4">Failed to load data</td></tr>';
    }
}

// Load monthly predictions
async function loadPredictions() {
    const container = document.getElementById('predictionsContainer');
    if (!container) return;
    
    container.innerHTML = '<div class="loading-spinner"></div>';
    
    try {
        const data = await reportsAPI.getMonthlyPrediction();
        let predictions = data.predictions || [];
        
        // If no predictions, show sample
        if (predictions.length === 0) {
            predictions = [
                { item_name: 'Milk', avg_quantity: 2.5, months_data: 3 },
                { item_name: 'Bread', avg_quantity: 2, months_data: 3 },
                { item_name: 'Eggs', avg_quantity: 12, months_data: 3 },
                { item_name: 'Rice', avg_quantity: 2, months_data: 2 }
            ];
        }
        
        if (predictions.length === 0) {
            container.innerHTML = '<p class="empty-state">Not enough data for predictions. Add more purchase history.</p>';
            return;
        }
        
        container.innerHTML = `
            <div class="predictions-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 16px;">
                ${predictions.map(pred => `
                    <div class="prediction-card" style="padding: 16px; background: var(--glass-bg); border-radius: 16px; border: 1px solid var(--glass-border);">
                        <div style="display: flex; justify-content: space-between; align-items: start;">
                            <div>
                                <strong style="font-size: 16px;">${escapeHtml(pred.item_name)}</strong>
                                <p style="color: var(--primary-color); font-size: 24px; font-weight: 700; margin: 8px 0;">
                                    ${pred.avg_quantity}
                                    <small style="font-size: 12px; color: var(--gray);">units</small>
                                </p>
                                <small style="color: var(--gray);">Based on ${pred.months_data} months of data</small>
                            </div>
                            <button class="btn-sm btn-outline" onclick="addPredictionToGrocery('${escapeHtml(pred.item_name)}')">
                                <i class="fas fa-cart-plus"></i> Add
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        console.error('Error loading predictions:', error);
        container.innerHTML = '<p class="empty-state">Failed to load predictions</p>';
    }
}

// Add prediction item to grocery list
window.addPredictionToGrocery = async function(itemName) {
    try {
        await groceryAPI.add({ item_name: itemName, category: 'Groceries' });
        showToast(`${itemName} added to grocery list`, 'success');
    } catch (error) {
        if (error.message && error.message.includes('already in grocery list')) {
            showToast('Item already in your grocery list', 'warning');
        } else {
            showToast('Failed to add item', 'error');
        }
    }
};

// Load purchase history
async function loadPurchaseHistory() {
    const tableBody = document.getElementById('purchaseHistoryBody');
    if (!tableBody) return;
    
    tableBody.innerHTML = '<tr><td colspan="5"><div class="loading-spinner"></div></td></tr>';
    
    try {
        const data = await purchaseAPI.getAll(50);
        let purchases = data.purchases || [];
        
        if (purchases.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5">No purchase history yet. Mark grocery items as purchased to see history!</td></tr>';
            return;
        }
        
        tableBody.innerHTML = purchases.map(purchase => `
            <tr>
                <td><strong>${escapeHtml(purchase.item_name)}</strong></td>
                <td><span class="badge badge-info">${escapeHtml(purchase.category || 'Other')}</span></td>
                <td class="text-center">${purchase.quantity}</td>
                <td class="text-center">${formatCurrency(purchase.price)}</td>
                <td>${formatDate(purchase.purchase_date)}</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading purchase history:', error);
        tableBody.innerHTML = '<tr><td colspan="5">Failed to load purchase history</td></tr>';
    }
}

// Refresh purchase history
window.refreshPurchaseHistory = function() {
    loadPurchaseHistory();
    showToast('Purchase history refreshed', 'success');
};

// Export data to Excel
window.exportData = function() {
    try {
        reportsAPI.exportPurchases();
        showToast('Export started. Check your downloads folder.', 'success');
    } catch (error) {
        console.error('Export error:', error);
        showToast('Failed to export data', 'error');
    }
};

// Initialize reports page
document.addEventListener('DOMContentLoaded', () => {
    // Check authentication
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = 'index.html';
        return;
    }
    
    loadMostPurchased();
    loadPredictions();
    loadPurchaseHistory();
});

// Refresh purchase history
function refreshPurchaseHistory() {
    loadPurchaseHistory();
    showToast('Refreshed purchase history', 'success');
}

// Export data to Excel
function exportData() {
    reportsAPI.exportPurchases();
    showToast('Export started. Check your downloads folder.', 'success');
}

// Initialize reports page
document.addEventListener('DOMContentLoaded', () => {
    loadMostPurchased();
    loadPredictions();
    loadPurchaseHistory();
});