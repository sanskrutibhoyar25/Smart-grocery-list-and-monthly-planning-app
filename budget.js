/**
 * Budget Module - Complete Version
 * Handles budget management and expense tracking
 */

let categoryChart = null;
let trendChart = null;

// Load budget data
async function loadBudget() {
    try {
        const data = await budgetAPI.get();
        const budget = data.budget;
        
        if (budget) {
            document.getElementById('totalBudget').textContent = formatCurrency(budget.budget_amount || 0);
            document.getElementById('spentAmount').textContent = formatCurrency(budget.spent_amount || 0);
            document.getElementById('remainingAmount').textContent = formatCurrency(budget.remaining || 0);
            
            const utilization = budget.utilization || 0;
            const progressBar = document.getElementById('budgetProgress');
            if (progressBar) {
                progressBar.style.width = `${Math.min(utilization, 100)}%`;
                // Change color based on utilization
                if (utilization >= 100) {
                    progressBar.style.background = '#ef4444';
                } else if (utilization >= 80) {
                    progressBar.style.background = '#f59e0b';
                } else {
                    progressBar.style.background = 'linear-gradient(90deg, #6366f1, #818cf8)';
                }
            }
        }
    } catch (error) {
        console.error('Error loading budget:', error);
        showToast('Failed to load budget data', 'error');
    }
}

// Load category spending chart
async function loadCategorySpending() {
    const canvas = document.getElementById('categoryChart');
    if (!canvas) return;
    
    try {
        const data = await reportsAPI.getCategorySpending();
        const categories = data.categories || [];
        
        if (categories.length === 0) {
            // Show sample data if no real data
            const sampleData = [
                { category: 'Groceries', total: 250 },
                { category: 'Dairy', total: 80 },
                { category: 'Vegetables', total: 60 },
                { category: 'Meat', total: 120 },
                { category: 'Fruits', total: 40 }
            ];
            categories.push(...sampleData);
        }
        
        const ctx = canvas.getContext('2d');
        
        if (categoryChart) {
            categoryChart.destroy();
        }
        
        categoryChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: categories.map(c => c.category || 'Other'),
                datasets: [{
                    data: categories.map(c => c.total || 0),
                    backgroundColor: [
                        '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
                        '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6b7280'
                    ],
                    borderWidth: 0,
                    hoverOffset: 10
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { 
                            font: { size: 11 },
                            boxWidth: 10
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.raw || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = ((value / total) * 100).toFixed(1);
                                return `${label}: ${formatCurrency(value)} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Error loading category spending:', error);
    }
}

// Load budget history trend
async function loadBudgetHistory() {
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;
    
    try {
        const data = await budgetAPI.getHistory();
        let history = data.history || [];
        
        // If no history, create sample data
        if (history.length === 0) {
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
            history = months.map((month, i) => ({
                month: `2026-${String(i+1).padStart(2, '0')}-01`,
                budget_amount: 500,
                spent_amount: [200, 250, 300, 280, 350, 400][i]
            }));
        }
        
        // Sort by month
        history.sort((a, b) => new Date(a.month) - new Date(b.month));
        
        const months = history.map(h => {
            const date = new Date(h.month);
            return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
        });
        
        const budgetAmounts = history.map(h => h.budget_amount);
        const spentAmounts = history.map(h => h.spent_amount);
        
        const ctx = canvas.getContext('2d');
        
        if (trendChart) {
            trendChart.destroy();
        }
        
        trendChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: months,
                datasets: [
                    {
                        label: 'Budget',
                        data: budgetAmounts,
                        borderColor: '#6366f1',
                        backgroundColor: 'rgba(99, 102, 241, 0.1)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.4,
                        pointRadius: 4,
                        pointBackgroundColor: '#6366f1'
                    },
                    {
                        label: 'Spent',
                        data: spentAmounts,
                        borderColor: '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.4,
                        pointRadius: 4,
                        pointBackgroundColor: '#ef4444'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `${context.dataset.label}: ${formatCurrency(context.raw)}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return formatCurrency(value);
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Error loading budget history:', error);
    }
}

// Load categories for expense dropdown
async function loadExpenseCategories() {
    try {
        const categories = await categoriesAPI.getAll();
        const select = document.getElementById('expenseCategory');
        if (select && categories.categories) {
            select.innerHTML = '<option value="">Select Category</option>' +
                categories.categories.map(cat => `<option value="${cat}">${cat}</option>`).join('');
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

// Add expense
window.addExpense = async function() {
    const amountInput = document.getElementById('expenseAmount');
    const amount = parseFloat(amountInput.value);
    const category = document.getElementById('expenseCategory').value;
    const description = document.getElementById('expenseDesc').value;
    
    if (isNaN(amount) || amount <= 0) {
        showToast('Please enter a valid amount', 'error');
        return;
    }
    
    if (!category) {
        showToast('Please select a category', 'error');
        return;
    }
    
    try {
        await budgetAPI.addExpense(amount, category, description);
        showToast('Expense recorded successfully', 'success');
        amountInput.value = '';
        document.getElementById('expenseDesc').value = '';
        loadBudget();
        loadCategorySpending();
        loadBudgetHistory();
    } catch (error) {
        console.error('Error adding expense:', error);
        showToast('Failed to record expense', 'error');
    }
};

// Open set budget modal
window.openSetBudgetModal = function() {
    const today = new Date();
    const yearMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    document.getElementById('budgetMonth').value = yearMonth;
    document.getElementById('budgetAmount').value = '';
    document.getElementById('budgetModal').classList.add('active');
};

// Set budget
window.setBudget = async function() {
    const month = document.getElementById('budgetMonth').value + '-01';
    const amount = parseFloat(document.getElementById('budgetAmount').value);
    
    if (isNaN(amount) || amount <= 0) {
        showToast('Please enter a valid amount', 'error');
        return;
    }
    
    try {
        await budgetAPI.set(amount, month);
        showToast('Budget set successfully', 'success');
        closeBudgetModal();
        loadBudget();
        loadBudgetHistory();
    } catch (error) {
        console.error('Error setting budget:', error);
        showToast('Failed to set budget', 'error');
    }
};

// Close budget modal
window.closeBudgetModal = function() {
    document.getElementById('budgetModal').classList.remove('active');
};

// Initialize budget page
document.addEventListener('DOMContentLoaded', () => {
    // Check authentication
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = 'index.html';
        return;
    }
    
    loadBudget();
    loadCategorySpending();
    loadBudgetHistory();
    loadExpenseCategories();
    
    // Close modal on outside click
    const modal = document.getElementById('budgetModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeBudgetModal();
            }
        });
    }
});