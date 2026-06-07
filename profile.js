/**
 * Profile Module - Complete Version
 * Handles user profile management and account settings
 */

// Load user profile
async function loadProfile() {
    try {
        const data = await userAPI.getProfile();
        const user = data.user;
        
        if (user) {
            document.getElementById('profileName').value = user.name;
            document.getElementById('profileEmail').value = user.email;
            
            if (user.created_at) {
                document.getElementById('memberSince').value = formatDate(user.created_at);
            }
        }
    } catch (error) {
        console.error('Error loading profile:', error);
        showToast('Failed to load profile', 'error');
    }
}

// Update profile
window.updateProfile = async function() {
    const name = document.getElementById('profileName').value;
    
    if (!name) {
        showToast('Please enter your name', 'error');
        return;
    }
    
    try {
        await userAPI.updateProfile(name);
        
        // Update localStorage
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        user.name = name;
        localStorage.setItem('user', JSON.stringify(user));
        
        // Update greeting if on dashboard
        const userNameSpan = document.getElementById('userName');
        if (userNameSpan) {
            userNameSpan.textContent = name.split(' ')[0];
        }
        
        showToast('Profile updated successfully', 'success');
    } catch (error) {
        console.error('Error updating profile:', error);
        showToast('Failed to update profile', 'error');
    }
};

// Load user settings
async function loadSettings() {
    try {
        const data = await userAPI.getSettings();
        const settings = data.settings;
        
        if (settings) {
            document.getElementById('darkModePref').checked = settings.dark_mode === 1 || settings.dark_mode === true;
            document.getElementById('notificationsPref').checked = settings.notifications_enabled === 1 || settings.notifications_enabled === true;
            
            // Apply dark mode based on preference
            if (settings.dark_mode) {
                document.documentElement.setAttribute('data-theme', 'dark');
                localStorage.setItem('theme', 'dark');
            }
        }
    } catch (error) {
        console.error('Error loading settings:', error);
    }
}

// Update settings
window.updateSettings = async function() {
    const darkMode = document.getElementById('darkModePref').checked;
    const notifications = document.getElementById('notificationsPref').checked;
    const currency = document.getElementById('currencyPref').value;
    
    try {
        await userAPI.updateSettings({
            dark_mode: darkMode,
            notifications_enabled: notifications,
            currency: currency
        });
        
        // Apply dark mode immediately
        if (darkMode) {
            document.documentElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('theme', 'dark');
        } else {
            document.documentElement.removeAttribute('data-theme');
            localStorage.setItem('theme', 'light');
        }
        
        showToast('Settings saved successfully', 'success');
    } catch (error) {
        console.error('Error saving settings:', error);
        showToast('Failed to save settings', 'error');
    }
};

// Load account statistics
async function loadAccountStats() {
    try {
        // Get pantry count
        const pantryData = await pantryAPI.getAll();
        const pantryCount = (pantryData.items || []).length;
        document.getElementById('statPantryItems').textContent = pantryCount;
        
        // Get purchase history
        const purchaseData = await purchaseAPI.getAll();
        const purchases = purchaseData.purchases || [];
        document.getElementById('statPurchases').textContent = purchases.length;
        
        const totalSpent = purchases.reduce((sum, p) => sum + (p.price * p.quantity), 0);
        document.getElementById('statTotalSpent').textContent = formatCurrency(totalSpent);
        
        // Get meal plans count
        const mealData = await mealAPI.get();
        const meals = mealData.meals || [];
        const nonEmptyMeals = meals.filter(m => m.breakfast || m.lunch || m.dinner);
        document.getElementById('statMeals').textContent = nonEmptyMeals.length;
        
    } catch (error) {
        console.error('Error loading account stats:', error);
        // Set default values
        document.getElementById('statPantryItems').textContent = '0';
        document.getElementById('statPurchases').textContent = '0';
        document.getElementById('statTotalSpent').textContent = formatCurrency(0);
        document.getElementById('statMeals').textContent = '0';
    }
}

// Delete account
window.deleteAccount = async function() {
    const confirmed = confirm(
        '⚠️ WARNING: This action cannot be undone!\n\n' +
        'Deleting your account will permanently remove:\n' +
        '• All pantry items\n' +
        '• All grocery lists\n' +
        '• Purchase history\n' +
        '• Meal plans\n' +
        '• Budget data\n\n' +
        'Type "DELETE" to confirm.'
    );
    
    if (!confirmed) return;
    
    const confirmText = prompt('Please type "DELETE" to confirm account deletion:');
    if (confirmText !== 'DELETE') {
        showToast('Account deletion cancelled', 'info');
        return;
    }
    
    try {
        // Note: This requires a DELETE endpoint on the backend
        // For now, just clear local data and logout
        showToast('Account deletion feature requires backend implementation. Logging out instead.', 'warning');
        localStorage.clear();
        showToast('You have been logged out', 'info');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1500);
    } catch (error) {
        console.error('Error deleting account:', error);
        showToast('Failed to delete account', 'error');
    }
};

// Initialize profile page
document.addEventListener('DOMContentLoaded', () => {
    // Check authentication
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = 'index.html';
        return;
    }
    
    loadProfile();
    loadSettings();
    loadAccountStats();
});