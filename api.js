/**
 * API Service Module - Complete Version
 * Handles all API calls to the backend
 */

const API_BASE_URL = 'http://localhost:5000/api';

// Get auth token from localStorage
function getAuthToken() {
    return localStorage.getItem('token');
}

// Generic API request function with error handling
async function apiRequest(endpoint, options = {}) {
    const token = getAuthToken();
    
    const defaultHeaders = {
        'Content-Type': 'application/json',
    };
    
    if (token) {
        defaultHeaders['Authorization'] = `Bearer ${token}`;
    }
    
    const config = {
        ...options,
        headers: {
            ...defaultHeaders,
            ...options.headers
        }
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
        
        // Handle 401 Unauthorized
        if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            if (!window.location.href.includes('index.html')) {
                window.location.href = 'index.html';
            }
            throw new Error('Session expired. Please login again.');
        }
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Request failed');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// Pantry API endpoints
const pantryAPI = {
    getAll: async (category = 'all', search = '') => {
        let url = '/pantry';
        const params = new URLSearchParams();
        if (category && category !== 'all') params.append('category', category);
        if (search) params.append('search', search);
        if (params.toString()) url += `?${params.toString()}`;
        return await apiRequest(url);
    },
    
    add: async (item) => {
        return await apiRequest('/pantry', {
            method: 'POST',
            body: JSON.stringify(item)
        });
    },
    
    update: async (id, item) => {
        return await apiRequest(`/pantry/${id}`, {
            method: 'PUT',
            body: JSON.stringify(item)
        });
    },
    
    delete: async (id) => {
        return await apiRequest(`/pantry/${id}`, {
            method: 'DELETE'
        });
    },
    
    updateStock: async (id, quantity) => {
        return await apiRequest(`/pantry/stock/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ quantity })
        });
    }
};

// Grocery API endpoints
const groceryAPI = {
    getAll: async (status = 'pending') => {
        return await apiRequest(`/grocery?status=${status}`);
    },
    
    add: async (item) => {
        return await apiRequest('/grocery', {
            method: 'POST',
            body: JSON.stringify(item)
        });
    },
    
    markPurchased: async (id, price = 0) => {
        return await apiRequest(`/grocery/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ status: 'purchased', price })
        });
    },
    
    delete: async (id) => {
        return await apiRequest(`/grocery/${id}`, {
            method: 'DELETE'
        });
    },
    
    getSuggestions: async () => {
        return await apiRequest('/grocery/suggestions');
    }
};

// Budget API endpoints
const budgetAPI = {
    get: async (month = null) => {
        const url = month ? `/budget?month=${month}` : '/budget';
        return await apiRequest(url);
    },
    
    set: async (budgetAmount, month = null) => {
        const data = { budget_amount: budgetAmount };
        if (month) data.month = month;
        return await apiRequest('/budget', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    },
    
    addExpense: async (amount, category, description = '') => {
        return await apiRequest('/budget/expense', {
            method: 'POST',
            body: JSON.stringify({ amount, category, description })
        });
    },
    
    getHistory: async () => {
        return await apiRequest('/budget/history');
    }
};

// Purchase History API endpoints
const purchaseAPI = {
    getAll: async (limit = 50) => {
        return await apiRequest(`/purchases?limit=${limit}`);
    },
    
    add: async (purchase) => {
        return await apiRequest('/purchases', {
            method: 'POST',
            body: JSON.stringify(purchase)
        });
    }
};

// Meal Plans API endpoints
const mealAPI = {
    get: async (weekStart = null) => {
        const url = weekStart ? `/meals?week_start=${weekStart}` : '/meals';
        return await apiRequest(url);
    },
    
    save: async (mealPlan) => {
        return await apiRequest('/meals', {
            method: 'POST',
            body: JSON.stringify(mealPlan)
        });
    }
};

// Reports API endpoints
const reportsAPI = {
    getDashboard: async () => {
        return await apiRequest('/reports/dashboard');
    },
    
    getCategorySpending: async () => {
        return await apiRequest('/reports/category-spending');
    },
    
    getMostPurchased: async (limit = 10) => {
        return await apiRequest(`/reports/most-purchased?limit=${limit}`);
    },
    
    getMonthlyPrediction: async () => {
        return await apiRequest('/reports/monthly-prediction');
    },
    
    exportPurchases: () => {
        const token = getAuthToken();
        window.open(`${API_BASE_URL}/reports/export/purchases?token=${token}`, '_blank');
    }
};

// Categories API endpoints
const categoriesAPI = {
    getAll: async () => {
        return await apiRequest('/categories');
    }
};

// User API endpoints
const userAPI = {
    getProfile: async () => {
        return await apiRequest('/user/profile');
    },
    
    updateProfile: async (name) => {
        return await apiRequest('/user/profile', {
            method: 'PUT',
            body: JSON.stringify({ name })
        });
    },
    
    getSettings: async () => {
        return await apiRequest('/user/settings');
    },
    
    updateSettings: async (settings) => {
        return await apiRequest('/user/settings', {
            method: 'PUT',
            body: JSON.stringify(settings)
        });
    }
};

// Make APIs globally available
window.pantryAPI = pantryAPI;
window.groceryAPI = groceryAPI;
window.budgetAPI = budgetAPI;
window.purchaseAPI = purchaseAPI;
window.mealAPI = mealAPI;
window.reportsAPI = reportsAPI;
window.categoriesAPI = categoriesAPI;
window.userAPI = userAPI;