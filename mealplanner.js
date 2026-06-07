/**
 * Meal Planner Module - Complete Version
 * Handles weekly meal planning
 */

let currentMeals = [];
let currentWeekStart = '';

// Days of the week
const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Load meal plan
window.loadMealPlan = async function() {
    let weekStart = document.getElementById('weekStart').value;
    const tableBody = document.getElementById('mealTableBody');
    
    if (!tableBody) return;
    
    tableBody.innerHTML = '<tr><td colspan="5"><div class="loading-spinner"></div></td></tr>';
    
    if (!weekStart) {
        // Set to current week's Monday
        const today = new Date();
        const day = today.getDay();
        const diff = (day === 0 ? 6 : day - 1);
        const monday = new Date(today);
        monday.setDate(today.getDate() - diff);
        weekStart = monday.toISOString().split('T')[0];
        document.getElementById('weekStart').value = weekStart;
    }
    
    currentWeekStart = weekStart;
    
    try {
        const data = await mealAPI.get(currentWeekStart);
        currentMeals = data.meals || [];
        
        // If no meals, create empty template for all days
        if (currentMeals.length === 0) {
            currentMeals = daysOfWeek.map((day, index) => ({
                id: null,
                day: day,
                breakfast: '',
                lunch: '',
                dinner: '',
                week_start_date: currentWeekStart
            }));
        }
        
        renderMealTable();
    } catch (error) {
        console.error('Error loading meal plan:', error);
        tableBody.innerHTML = '<tr><td colspan="5">Failed to load meal plan. Please make sure the backend is running.</td></tr>';
    }
};

// Render meal table
function renderMealTable() {
    const tableBody = document.getElementById('mealTableBody');
    
    tableBody.innerHTML = currentMeals.map(meal => `
        <tr>
            <td><strong>${meal.day}</strong></td>
            <td style="background: ${meal.breakfast ? 'rgba(99,102,241,0.05)' : 'transparent'}">
                ${meal.breakfast || '<span style="color: var(--gray);">—</span>'}
            </td>
            <td style="background: ${meal.lunch ? 'rgba(99,102,241,0.05)' : 'transparent'}">
                ${meal.lunch || '<span style="color: var(--gray);">—</span>'}
            </td>
            <td style="background: ${meal.dinner ? 'rgba(99,102,241,0.05)' : 'transparent'}">
                ${meal.dinner || '<span style="color: var(--gray);">—</span>'}
            </td>
            <td>
                <button class="btn-sm btn-primary" onclick="openEditMealModal('${meal.day}')">
                    <i class="fas fa-edit"></i> Edit
                </button>
            </td>
        </tr>
    `).join('');
}

// Open edit meal modal
window.openEditMealModal = function(day) {
    const meal = currentMeals.find(m => m.day === day);
    
    document.getElementById('mealModalTitle').textContent = `Edit ${day}'s Meals`;
    document.getElementById('editDay').value = day;
    document.getElementById('editBreakfast').value = meal?.breakfast || '';
    document.getElementById('editLunch').value = meal?.lunch || '';
    document.getElementById('editDinner').value = meal?.dinner || '';
    
    document.getElementById('mealModal').classList.add('active');
};

// Save individual meal
window.saveMeal = async function() {
    const day = document.getElementById('editDay').value;
    const breakfast = document.getElementById('editBreakfast').value;
    const lunch = document.getElementById('editLunch').value;
    const dinner = document.getElementById('editDinner').value;
    
    try {
        await mealAPI.save({
            day: day,
            breakfast: breakfast,
            lunch: lunch,
            dinner: dinner,
            week_start: currentWeekStart
        });
        
        showToast(`Meal for ${day} saved successfully`, 'success');
        closeMealModal();
        loadMealPlan();
    } catch (error) {
        console.error('Error saving meal:', error);
        showToast('Failed to save meal', 'error');
    }
};

// Save all meals at once
window.saveAllMeals = async function() {
    showToast('Saving all meals...', 'info');
    
    let saved = 0;
    let failed = 0;
    
    for (const meal of currentMeals) {
        try {
            await mealAPI.save({
                day: meal.day,
                breakfast: meal.breakfast,
                lunch: meal.lunch,
                dinner: meal.dinner,
                week_start: currentWeekStart
            });
            saved++;
        } catch (error) {
            console.error(`Failed to save ${meal.day}:`, error);
            failed++;
        }
    }
    
    if (failed === 0) {
        showToast(`All ${saved} meals saved successfully!`, 'success');
    } else {
        showToast(`${saved} saved, ${failed} failed`, 'warning');
    }
};

// Generate grocery list from meal plans
window.generateGroceryFromMeals = async function() {
    // Extract all ingredients from meals
    const allMeals = currentMeals;
    const ingredients = new Map();
    
    // Common ingredient mappings
    const ingredientKeywords = {
        'pasta': 'Pasta', 'noodles': 'Noodles', 'rice': 'Rice', 
        'bread': 'Bread', 'toast': 'Bread',
        'milk': 'Milk', 'cheese': 'Cheese', 'yogurt': 'Yogurt', 
        'eggs': 'Eggs', 'butter': 'Butter',
        'chicken': 'Chicken', 'beef': 'Beef', 'pork': 'Pork', 'fish': 'Fish',
        'tomato': 'Tomatoes', 'onion': 'Onions', 'garlic': 'Garlic',
        'carrot': 'Carrots', 'potato': 'Potatoes', 'lettuce': 'Lettuce',
        'spinach': 'Spinach', 'broccoli': 'Broccoli', 'pepper': 'Bell Peppers',
        'apple': 'Apples', 'banana': 'Bananas', 'orange': 'Oranges',
        'flour': 'Flour', 'sugar': 'Sugar', 'salt': 'Salt', 'pepper': 'Pepper',
        'oil': 'Cooking Oil', 'sauce': 'Sauce', 'spices': 'Spices'
    };
    
    allMeals.forEach(meal => {
        const mealText = `${meal.breakfast} ${meal.lunch} ${meal.dinner}`.toLowerCase();
        
        for (const [keyword, displayName] of Object.entries(ingredientKeywords)) {
            if (mealText.includes(keyword)) {
                const count = ingredients.get(displayName) || 0;
                ingredients.set(displayName, count + 1);
            }
        }
    });
    
    if (ingredients.size === 0) {
        showToast('No ingredients detected. Please add more details to your meals (e.g., "Chicken curry with rice").', 'warning');
        return;
    }
    
    // Add to grocery list
    const added = [];
    const alreadyExist = [];
    
    for (const [itemName] of ingredients) {
        try {
            await groceryAPI.add({ item_name: itemName, category: 'Groceries' });
            added.push(itemName);
        } catch (error) {
            if (error.message && error.message.includes('already in grocery list')) {
                alreadyExist.push(itemName);
            } else {
                console.error(`Failed to add ${itemName}:`, error);
            }
        }
    }
    
    const resultDiv = document.getElementById('generatedItems');
    if (resultDiv) {
        if (added.length > 0) {
            resultDiv.innerHTML = `
                <div class="alert-item success" style="margin-top: 16px;">
                    <i class="fas fa-check-circle"></i>
                    <strong>Added to grocery list:</strong> ${added.join(', ')}
                    ${alreadyExist.length ? `<br><small style="color: var(--gray);">Already in list: ${alreadyExist.join(', ')}</small>` : ''}
                </div>
            `;
            showToast(`Added ${added.length} items to grocery list!`, 'success');
            setTimeout(() => {
                resultDiv.innerHTML = '';
            }, 5000);
        } else if (alreadyExist.length > 0) {
            resultDiv.innerHTML = `
                <div class="alert-item warning" style="margin-top: 16px;">
                    <i class="fas fa-info-circle"></i>
                    Items already in your grocery list: ${alreadyExist.join(', ')}
                </div>
            `;
            showToast('Items already in your grocery list', 'info');
        } else {
            showToast('No new items added to grocery list', 'info');
        }
    }
};

// Close meal modal
window.closeMealModal = function() {
    document.getElementById('mealModal').classList.remove('active');
};

// Initialize meal planner
document.addEventListener('DOMContentLoaded', () => {
    // Check authentication
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = 'index.html';
        return;
    }
    
    loadMealPlan();
    
    // Close modal on outside click
    const modal = document.getElementById('mealModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeMealModal();
            }
        });
    }
});