/**
 * Dashboard Module - Complete Version
 * Displays all dashboard metrics, charts, and alerts
 */

let spendingChart = null;

// Load all dashboard data
async function loadDashboard() {
    try {
        const data = await reportsAPI.getDashboard();
        console.log('Dashboard data loaded:', data);
        
        // Update budget summary
        if (data.budget) {
            document.getElementById('totalBudget').textContent = formatCurrency(data.budget.total);
            document.getElementById('spentAmount').textContent = formatCurrency(data.budget.spent);
            document.getElementById('remainingAmount').textContent = formatCurrency(data.budget.remaining);
            
            const utilization = data.budget.total > 0 ? (data.budget.spent / data.budget.total) * 100 : 0;
            const progressBar = document.getElementById('budgetProgress');
            if (progressBar) {
                progressBar.style.width = `${Math.min(utilization, 100)}%`;
                // Change color if over budget
                if (utilization > 100) {
                    progressBar.style.background = '#ef4444';
                } else if (utilization > 80) {
                    progressBar.style.background = '#f59e0b';
                } else {
                    progressBar.style.background = 'linear-gradient(90deg, #6366f1, #818cf8)';
                }
            }
        }
        
        // Update pantry health score
        if (data.health_score !== undefined) {
            const score = data.health_score;
            document.getElementById('healthScore').textContent = score;
            
            const circumference = 2 * Math.PI * 45;
            const offset = circumference - (score / 100) * circumference;
            const healthCircle = document.getElementById('healthCircle');
            if (healthCircle) {
                healthCircle.style.strokeDasharray = circumference;
                healthCircle.style.strokeDashoffset = offset;
                
                // Change color based on score
                if (score >= 70) {
                    healthCircle.style.stroke = '#10b981';
                } else if (score >= 40) {
                    healthCircle.style.stroke = '#f59e0b';
                } else {
                    healthCircle.style.stroke = '#ef4444';
                }
            }
            
            const healthMessage = document.getElementById('healthMessage');
            if (healthMessage) {
                if (score >= 80) {
                    healthMessage.textContent = 'Excellent! Your pantry is well stocked!';
                    healthMessage.style.color = '#10b981';
                } else if (score >= 60) {
                    healthMessage.textContent = 'Good, but could use some essentials.';
                    healthMessage.style.color = '#6366f1';
                } else if (score >= 40) {
                    healthMessage.textContent = 'Needs attention - stock up on essentials.';
                    healthMessage.style.color = '#f59e0b';
                } else {
                    healthMessage.textContent = 'Critical - please restock your pantry!';
                    healthMessage.style.color = '#ef4444';
                }
            }
        }
        
        // Create spending chart
        if (data.spending_chart && data.spending_chart.labels && data.spending_chart.labels.length > 0) {
            createSpendingChart(data.spending_chart.labels, data.spending_chart.data);
        }
        
        // Load alerts and recommendations
        await loadAlerts();
        await loadRecommendations();
        
    } catch (error) {
        console.error('Error loading dashboard:', error);
        showToast('Failed to load dashboard data. Please make sure the backend server is running.', 'error');
    }
}

// Load alerts (low stock and expiring items)
async function loadAlerts() {
    const alertsContainer = document.getElementById('alertsList');
    if (!alertsContainer) return;
    
    alertsContainer.innerHTML = '<div class="loading-spinner"></div>';
    
    try {
        const pantryData = await pantryAPI.getAll();
        const items = pantryData.items || [];
        
        const alerts = [];
        const today = new Date();
        
        items.forEach(item => {
            // Low stock alert
            if (item.quantity <= item.minimum_stock && item.minimum_stock > 0) {
                alerts.push({
                    type: 'low-stock',
                    icon: 'fa-exclamation-triangle',
                    message: `${item.item_name} is low (${item.quantity} ${item.unit} left, minimum: ${item.minimum_stock} ${item.unit})`,
                    className: 'warning'
                });
            }
            
            // Expiry alert
            if (item.expiry_date) {
                const expiryDate = new Date(item.expiry_date);
                const daysUntilExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
                
                if (daysUntilExpiry < 0) {
                    alerts.push({
                        type: 'expired',
                        icon: 'fa-skull-crossbones',
                        message: `${item.item_name} has expired! Please dispose of it.`,
                        className: 'danger'
                    });
                } else if (daysUntilExpiry <= 3) {
                    alerts.push({
                        type: 'expiring-soon',
                        icon: 'fa-clock',
                        message: `${item.item_name} expires in ${daysUntilExpiry} days! Use it soon.`,
                        className: 'danger'
                    });
                } else if (daysUntilExpiry <= 7) {
                    alerts.push({
                        type: 'expiring-soon',
                        icon: 'fa-hourglass-half',
                        message: `${item.item_name} expires in ${daysUntilExpiry} days`,
                        className: 'warning'
                    });
                }
            }
        });
        
        if (alerts.length === 0) {
            alertsContainer.innerHTML = '<div class="alert-item success"><i class="fas fa-check-circle"></i> No alerts - everything looks good!</div>';
        } else {
            alertsContainer.innerHTML = alerts.map(alert => `
                <div class="alert-item ${alert.className}">
                    <i class="fas ${alert.icon}"></i>
                    ${alert.message}
                </div>
            `).join('');
        }
        
    } catch (error) {
        console.error('Error loading alerts:', error);
        alertsContainer.innerHTML = '<div class="alert-item">Failed to load alerts. Make sure you have added some items to your pantry.</div>';
    }
}

// Load grocery recommendations
async function loadRecommendations() {
    const recommendationsContainer = document.getElementById('recommendationsList');
    if (!recommendationsContainer) return;
    
    recommendationsContainer.innerHTML = '<div class="loading-spinner"></div>';
    
    try {
        const suggestions = await groceryAPI.getSuggestions();
        const recommendations = suggestions.suggestions || [];
        
        if (recommendations.length === 0) {
            recommendationsContainer.innerHTML = '<div class="recommendation-item">No recommendations at this time. Your pantry looks good!</div>';
        } else {
            recommendationsContainer.innerHTML = recommendations.slice(0, 5).map(rec => `
                <div class="recommendation-item">
                    <div style="flex: 1;">
                        <strong>${escapeHtml(rec.item_name)}</strong>
                        <span class="badge ${rec.priority === 'high' ? 'badge-danger' : 'badge-info'}" style="margin-left: 8px;">${rec.priority}</span>
                        <p style="font-size: 12px; color: var(--gray); margin-top: 4px;">${rec.reason}</p>
                    </div>
                    <button class="btn-sm btn-outline" onclick="addToGrocery('${escapeHtml(rec.item_name)}', '${escapeHtml(rec.category)}')">
                        <i class="fas fa-plus"></i> Add
                    </button>
                </div>
            `).join('');
        }
        
    } catch (error) {
        console.error('Error loading recommendations:', error);
        recommendationsContainer.innerHTML = '<div class="recommendation-item">Failed to load recommendations</div>';
    }
}

// Add item directly to grocery list
window.addToGrocery = async function(itemName, category) {
    try {
        await groceryAPI.add({ item_name: itemName, category: category || 'Groceries' });
        showToast(`${itemName} added to grocery list!`, 'success');
        loadRecommendations(); // Refresh recommendations
    } catch (error) {
        if (error.message && error.message.includes('already in grocery list')) {
            showToast('Item already in your grocery list', 'warning');
        } else {
            console.error('Error adding to grocery:', error);
            showToast('Failed to add item', 'error');
        }
    }
};

// Create spending chart
function createSpendingChart(labels, data) {
    const ctx = document.getElementById('spendingChart');
    if (!ctx) return;
    
    const canvas = ctx.getContext('2d');
    
    if (spendingChart) {
        spendingChart.destroy();
    }
    
    spendingChart = new Chart(canvas, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Monthly Spending',
                data: data,
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointRadius: 5,
                pointHoverRadius: 7,
                pointBackgroundColor: '#6366f1',
                pointBorderColor: '#fff',
                pointBorderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        font: { size: 12, weight: 'bold' }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Spent: ${formatCurrency(context.raw)}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    },
                    ticks: {
                        callback: function(value) {
                            return formatCurrency(value);
                        }
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// Add sample data for testing (helpful for new users)
window.addSampleData = async function() {
    try {
        showToast('Adding sample data...', 'info');
        
        // Add sample pantry items
        const sampleItems = [
            { item_name: 'Rice', category: 'Grains', quantity: 2.5, unit: 'kg', minimum_stock: 1, expiry_date: null },
            { item_name: 'Milk', category: 'Dairy', quantity: 1, unit: 'l', minimum_stock: 0.5, expiry_date: getFutureDate(5) },
            { item_name: 'Bread', category: 'Grains', quantity: 1, unit: 'pcs', minimum_stock: 0.5, expiry_date: getFutureDate(2) },
            { item_name: 'Eggs', category: 'Dairy', quantity: 6, unit: 'pcs', minimum_stock: 4, expiry_date: getFutureDate(10) },
            { item_name: 'Apples', category: 'Fruits', quantity: 3, unit: 'pcs', minimum_stock: 2, expiry_date: getFutureDate(7) },
            { item_name: 'Chicken', category: 'Meat', quantity: 1, unit: 'kg', minimum_stock: 0.5, expiry_date: getFutureDate(3) },
            { item_name: 'Butter', category: 'Dairy', quantity: 0.5, unit: 'kg', minimum_stock: 0.2, expiry_date: getFutureDate(15) },
            { item_name: 'Tomatoes', category: 'Vegetables', quantity: 4, unit: 'pcs', minimum_stock: 2, expiry_date: getFutureDate(4) }
        ];
        
        for (const item of sampleItems) {
            try {
                await pantryAPI.add(item);
            } catch (e) {
                console.log('Item might already exist:', item.item_name);
            }
        }
        
        // Add sample budget
        await budgetAPI.set(500);
        
        showToast('Sample data added successfully! Refresh to see changes.', 'success');
        setTimeout(() => location.reload(), 1500);
    } catch (error) {
        console.error('Error adding sample data:', error);
        showToast('Failed to add sample data', 'error');
    }
};

function getFutureDate(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().split('T')[0];
}

// Refresh dashboard data
window.refreshDashboard = function() {
    showToast('Refreshing dashboard...', 'info');
    loadDashboard();
};

// Initialize dashboard
document.addEventListener('DOMContentLoaded', () => {
    console.log('Dashboard initializing...');
    
    // Check if user is logged in
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = 'index.html';
        return;
    }
    
    loadDashboard();
    
    // Auto-refresh every 30 seconds
    setInterval(() => {
        loadDashboard();
    }, 30000);
});