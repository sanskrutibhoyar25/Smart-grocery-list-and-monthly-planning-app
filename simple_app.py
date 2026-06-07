 
"""
Smart Pantry & Grocery Planner - Simplified Working Backend
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import jwt
import datetime
import hashlib
from functools import wraps

app = Flask(__name__)
CORS(app, origins=["http://127.0.0.1:5500", "http://localhost:5500", "http://localhost:3000", "*"])

app.config['SECRET_KEY'] = 'smart-pantry-secret-key-2026'

# In-memory storage
users = {}
pantry_items = {}
grocery_items = {}
budgets = {}
purchases = {}
meal_plans = {}
user_settings = {}

# Helper function to generate JWT
def generate_token(user_id):
    payload = {
        'user_id': user_id,
        'exp': datetime.datetime.utcnow() + datetime.timedelta(days=7)
    }
    return jwt.encode(payload, app.config['SECRET_KEY'], algorithm='HS256')

# Helper function to verify JWT
def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization')
        
        if not token:
            return jsonify({'error': 'Token is missing'}), 401
        
        try:
            if token.startswith('Bearer '):
                token = token[7:]
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            request.user_id = data['user_id']
        except:
            return jsonify({'error': 'Invalid token'}), 401
        
        return f(*args, **kwargs)
    return decorated

# ==================== AUTHENTICATION ROUTES ====================

@app.route('/api/register', methods=['POST'])
def register():
    data = request.get_json()
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    
    if not all([name, email, password]):
        return jsonify({'error': 'All fields are required'}), 400
    
    if email in users:
        return jsonify({'error': 'Email already exists'}), 409
    
    # Hash password
    hashed = hashlib.sha256(password.encode()).hexdigest()
    
    user_id = len(users) + 1
    users[email] = {
        'id': user_id,
        'name': name,
        'email': email,
        'password': hashed,
        'created_at': datetime.datetime.now().isoformat()
    }
    
    # Initialize empty lists for this user
    pantry_items[user_id] = [
        {'id': 1, 'item_name': 'Rice', 'category': 'Grains', 'quantity': 2.5, 'unit': 'kg', 'minimum_stock': 1, 'expiry_date': None},
        {'id': 2, 'item_name': 'Milk', 'category': 'Dairy', 'quantity': 1, 'unit': 'l', 'minimum_stock': 0.5, 'expiry_date': (datetime.date.today() + datetime.timedelta(days=5)).isoformat()},
        {'id': 3, 'item_name': 'Bread', 'category': 'Grains', 'quantity': 1, 'unit': 'pcs', 'minimum_stock': 0.5, 'expiry_date': (datetime.date.today() + datetime.timedelta(days=2)).isoformat()},
        {'id': 4, 'item_name': 'Eggs', 'category': 'Dairy', 'quantity': 6, 'unit': 'pcs', 'minimum_stock': 4, 'expiry_date': (datetime.date.today() + datetime.timedelta(days=10)).isoformat()},
        {'id': 5, 'item_name': 'Apples', 'category': 'Fruits', 'quantity': 3, 'unit': 'pcs', 'minimum_stock': 2, 'expiry_date': (datetime.date.today() + datetime.timedelta(days=7)).isoformat()},
        {'id': 6, 'item_name': 'Chicken', 'category': 'Meat', 'quantity': 1, 'unit': 'kg', 'minimum_stock': 0.5, 'expiry_date': (datetime.date.today() + datetime.timedelta(days=3)).isoformat()},
    ]
    grocery_items[user_id] = [
        {'id': 1, 'item_name': 'Butter', 'category': 'Dairy', 'status': 'pending'},
        {'id': 2, 'item_name': 'Tomatoes', 'category': 'Vegetables', 'status': 'pending'},
    ]
    budgets[user_id] = {
        datetime.date.today().strftime('%Y-%m-01'): {'budget_amount': 500, 'spent_amount': 250}
    }
    user_settings[user_id] = {'dark_mode': False, 'notifications_enabled': True}
    
    return jsonify({'message': 'User registered successfully'}), 201

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')
    
    if not all([email, password]):
        return jsonify({'error': 'Email and password required'}), 400
    
    if email not in users:
        return jsonify({'error': 'Invalid credentials'}), 401
    
    user = users[email]
    hashed = hashlib.sha256(password.encode()).hexdigest()
    
    if hashed != user['password']:
        return jsonify({'error': 'Invalid credentials'}), 401
    
    token = generate_token(user['id'])
    
    return jsonify({
        'token': token,
        'user': {
            'id': user['id'],
            'name': user['name'],
            'email': user['email']
        }
    })

@app.route('/api/verify', methods=['GET'])
@token_required
def verify_token():
    user_id = request.user_id
    for email, user in users.items():
        if user['id'] == user_id:
            return jsonify({'user': {'id': user['id'], 'name': user['name'], 'email': user['email']}})
    return jsonify({'error': 'User not found'}), 404

# ==================== PANTRY ROUTES ====================

@app.route('/api/pantry', methods=['GET'])
@token_required
def get_pantry():
    user_id = request.user_id
    category = request.args.get('category')
    search = request.args.get('search')
    
    items = pantry_items.get(user_id, [])
    
    if category and category != 'all':
        items = [i for i in items if i['category'] == category]
    if search:
        items = [i for i in items if search.lower() in i['item_name'].lower()]
    
    return jsonify({'items': items})

@app.route('/api/pantry', methods=['POST'])
@token_required
def add_pantry_item():
    user_id = request.user_id
    data = request.get_json()
    
    if user_id not in pantry_items:
        pantry_items[user_id] = []
    
    new_id = max([i['id'] for i in pantry_items[user_id]] + [0]) + 1
    new_item = {
        'id': new_id,
        'item_name': data.get('item_name'),
        'category': data.get('category'),
        'quantity': float(data.get('quantity')),
        'unit': data.get('unit'),
        'minimum_stock': float(data.get('minimum_stock', 0)),
        'expiry_date': data.get('expiry_date')
    }
    pantry_items[user_id].append(new_item)
    
    return jsonify({'message': 'Item added', 'id': new_id}), 201

@app.route('/api/pantry/<int:item_id>', methods=['PUT'])
@token_required
def update_pantry_item(item_id):
    user_id = request.user_id
    data = request.get_json()
    
    items = pantry_items.get(user_id, [])
    for i, item in enumerate(items):
        if item['id'] == item_id:
            items[i]['item_name'] = data.get('item_name', item['item_name'])
            items[i]['category'] = data.get('category', item['category'])
            items[i]['quantity'] = float(data.get('quantity', item['quantity']))
            items[i]['unit'] = data.get('unit', item['unit'])
            items[i]['minimum_stock'] = float(data.get('minimum_stock', item['minimum_stock']))
            items[i]['expiry_date'] = data.get('expiry_date', item['expiry_date'])
            return jsonify({'message': 'Item updated'})
    
    return jsonify({'error': 'Item not found'}), 404

@app.route('/api/pantry/<int:item_id>', methods=['DELETE'])
@token_required
def delete_pantry_item(item_id):
    user_id = request.user_id
    items = pantry_items.get(user_id, [])
    
    for i, item in enumerate(items):
        if item['id'] == item_id:
            pantry_items[user_id].pop(i)
            return jsonify({'message': 'Item deleted'})
    
    return jsonify({'error': 'Item not found'}), 404

@app.route('/api/pantry/stock/<int:item_id>', methods=['PATCH'])
@token_required
def update_stock(item_id):
    user_id = request.user_id
    data = request.get_json()
    new_quantity = data.get('quantity')
    
    items = pantry_items.get(user_id, [])
    for i, item in enumerate(items):
        if item['id'] == item_id:
            items[i]['quantity'] = float(new_quantity)
            return jsonify({'message': 'Stock updated'})
    
    return jsonify({'error': 'Item not found'}), 404

# ==================== GROCERY ROUTES ====================

@app.route('/api/grocery', methods=['GET'])
@token_required
def get_grocery():
    user_id = request.user_id
    status = request.args.get('status', 'pending')
    items = grocery_items.get(user_id, [])
    filtered = [item for item in items if item['status'] == status]
    return jsonify({'items': filtered})

@app.route('/api/grocery', methods=['POST'])
@token_required
def add_grocery_item():
    user_id = request.user_id
    data = request.get_json()
    
    if user_id not in grocery_items:
        grocery_items[user_id] = []
    
    new_id = max([i['id'] for i in grocery_items[user_id]] + [0]) + 1
    new_item = {
        'id': new_id,
        'item_name': data.get('item_name'),
        'category': data.get('category'),
        'status': 'pending'
    }
    grocery_items[user_id].append(new_item)
    
    return jsonify({'message': 'Item added', 'id': new_id}), 201

@app.route('/api/grocery/<int:item_id>', methods=['PUT'])
@token_required
def update_grocery_item(item_id):
    user_id = request.user_id
    data = request.get_json()
    
    items = grocery_items.get(user_id, [])
    for i, item in enumerate(items):
        if item['id'] == item_id:
            items[i]['status'] = data.get('status', 'purchased')
            return jsonify({'message': 'Item updated'})
    
    return jsonify({'error': 'Item not found'}), 404

@app.route('/api/grocery/<int:item_id>', methods=['DELETE'])
@token_required
def delete_grocery_item(item_id):
    user_id = request.user_id
    items = grocery_items.get(user_id, [])
    
    for i, item in enumerate(items):
        if item['id'] == item_id:
            grocery_items[user_id].pop(i)
            return jsonify({'message': 'Item deleted'})
    
    return jsonify({'error': 'Item not found'}), 404

@app.route('/api/grocery/suggestions', methods=['GET'])
@token_required
def get_grocery_suggestions():
    user_id = request.user_id
    
    suggestions = []
    pantry = pantry_items.get(user_id, [])
    
    for item in pantry:
        if item['quantity'] <= item['minimum_stock'] and item['minimum_stock'] > 0:
            suggestions.append({
                'item_name': item['item_name'],
                'category': item['category'],
                'reason': f'Low stock: only {item["quantity"]} {item["unit"]} left',
                'priority': 'high'
            })
    
    return jsonify({'suggestions': suggestions[:10]})

# ==================== BUDGET ROUTES ====================

@app.route('/api/budget', methods=['GET'])
@token_required
def get_budget():
    user_id = request.user_id
    month = request.args.get('month')
    
    if not month:
        month = datetime.date.today().strftime('%Y-%m-01')
    
    user_budget = budgets.get(user_id, {})
    budget_data = user_budget.get(month, {'budget_amount': 500, 'spent_amount': 0})
    
    budget_data['remaining'] = budget_data['budget_amount'] - budget_data['spent_amount']
    budget_data['utilization'] = (budget_data['spent_amount'] / budget_data['budget_amount'] * 100) if budget_data['budget_amount'] > 0 else 0
    budget_data['month'] = month
    
    return jsonify({'budget': budget_data})

@app.route('/api/budget', methods=['POST', 'PUT'])
@token_required
def set_budget():
    user_id = request.user_id
    data = request.get_json()
    
    month = data.get('month', datetime.date.today().strftime('%Y-%m-01'))
    budget_amount = data.get('budget_amount')
    
    if user_id not in budgets:
        budgets[user_id] = {}
    
    if month not in budgets[user_id]:
        budgets[user_id][month] = {'budget_amount': 0, 'spent_amount': 0}
    
    budgets[user_id][month]['budget_amount'] = float(budget_amount)
    
    return jsonify({'message': 'Budget set successfully'})

@app.route('/api/budget/expense', methods=['POST'])
@token_required
def add_expense():
    user_id = request.user_id
    data = request.get_json()
    
    amount = data.get('amount')
    
    current_month = datetime.date.today().strftime('%Y-%m-01')
    
    if user_id not in budgets:
        budgets[user_id] = {}
    
    if current_month not in budgets[user_id]:
        budgets[user_id][current_month] = {'budget_amount': 0, 'spent_amount': 0}
    
    budgets[user_id][current_month]['spent_amount'] += float(amount)
    
    return jsonify({'message': 'Expense recorded'})

@app.route('/api/budget/history', methods=['GET'])
@token_required
def get_budget_history():
    user_id = request.user_id
    user_budget = budgets.get(user_id, {})
    
    history = []
    for month, data in user_budget.items():
        history.append({
            'month': month,
            'budget_amount': data['budget_amount'],
            'spent_amount': data['spent_amount']
        })
    
    return jsonify({'history': sorted(history, key=lambda x: x['month'])[-6:]})

# ==================== PURCHASE HISTORY ====================

@app.route('/api/purchases', methods=['GET'])
@token_required
def get_purchases():
    user_id = request.user_id
    purchases_list = purchases.get(user_id, [])
    return jsonify({'purchases': purchases_list})

# ==================== MEAL PLANNER ====================

@app.route('/api/meals', methods=['GET'])
@token_required
def get_meal_plans():
    user_id = request.user_id
    week_start = request.args.get('week_start')
    
    meals = meal_plans.get(user_id, [])
    
    # Return sample meals if none exist
    if not meals and week_start:
        days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        meals = [{'id': i, 'day': day, 'breakfast': '', 'lunch': '', 'dinner': '', 'week_start_date': week_start} for i, day in enumerate(days)]
    
    return jsonify({'meals': meals, 'week_start': week_start})

@app.route('/api/meals', methods=['POST'])
@token_required
def save_meal_plan():
    user_id = request.user_id
    data = request.get_json()
    
    if user_id not in meal_plans:
        meal_plans[user_id] = []
    
    # Update or add meal
    day = data.get('day')
    existing = None
    for i, meal in enumerate(meal_plans[user_id]):
        if meal['day'] == day and meal.get('week_start_date') == data.get('week_start'):
            existing = i
            break
    
    if existing is not None:
        meal_plans[user_id][existing] = data
    else:
        data['id'] = len(meal_plans[user_id]) + 1
        meal_plans[user_id].append(data)
    
    return jsonify({'message': 'Meal plan saved'})

# ==================== REPORTS ====================

@app.route('/api/reports/dashboard', methods=['GET'])
@token_required
def get_dashboard():
    user_id = request.user_id
    
    # Get budget
    current_month = datetime.date.today().strftime('%Y-%m-01')
    user_budget = budgets.get(user_id, {})
    budget_data = user_budget.get(current_month, {'budget_amount': 500, 'spent_amount': 250})
    
    # Get pantry items
    pantry = pantry_items.get(user_id, [])
    
    # Calculate health score
    essential_items = ['Rice', 'Bread', 'Milk', 'Eggs', 'Apples', 'Chicken']
    available = sum(1 for item in pantry if item['item_name'] in essential_items)
    health_score = round((available / len(essential_items)) * 100, 1)
    
    # Get low stock count
    low_stock = sum(1 for item in pantry if item['quantity'] <= item['minimum_stock'] and item['minimum_stock'] > 0)
    
    # Get expiring count
    today = datetime.date.today()
    expiring = sum(1 for item in pantry if item['expiry_date'] and (datetime.date.fromisoformat(item['expiry_date']) - today).days <= 7)
    
    # Get spending chart data (last 6 months)
    months = []
    spending_data = []
    for i in range(5, -1, -1):
        month_date = datetime.date.today().replace(day=1) - datetime.timedelta(days=30*i)
        month_str = month_date.strftime('%b')
        month_key = month_date.strftime('%Y-%m-01')
        
        months.append(month_str)
        spent = user_budget.get(month_key, {}).get('spent_amount', 0)
        spending_data.append(spent)
    
    return jsonify({
        'budget': {
            'total': budget_data['budget_amount'],
            'spent': budget_data['spent_amount'],
            'remaining': budget_data['budget_amount'] - budget_data['spent_amount']
        },
        'pantry_total': len(pantry),
        'low_stock_count': low_stock,
        'expiring_count': expiring,
        'health_score': health_score,
        'spending_chart': {
            'labels': months,
            'data': spending_data
        }
    })

@app.route('/api/reports/category-spending', methods=['GET'])
@token_required
def get_category_spending():
    # Return sample category spending
    return jsonify({
        'categories': [
            {'category': 'Groceries', 'total': 150},
            {'category': 'Dairy', 'total': 80},
            {'category': 'Vegetables', 'total': 60},
            {'category': 'Fruits', 'total': 40},
            {'category': 'Meat', 'total': 120}
        ]
    })

@app.route('/api/reports/most-purchased', methods=['GET'])
@token_required
def get_most_purchased():
    return jsonify({
        'items': [
            {'item_name': 'Milk', 'category': 'Dairy', 'total_quantity': 12, 'purchase_count': 6},
            {'item_name': 'Bread', 'category': 'Grains', 'total_quantity': 10, 'purchase_count': 5},
            {'item_name': 'Eggs', 'category': 'Dairy', 'total_quantity': 48, 'purchase_count': 4},
            {'item_name': 'Rice', 'category': 'Grains', 'total_quantity': 8, 'purchase_count': 4},
            {'item_name': 'Apples', 'category': 'Fruits', 'total_quantity': 15, 'purchase_count': 3}
        ]
    })

@app.route('/api/reports/monthly-prediction', methods=['GET'])
@token_required
def get_monthly_prediction():
    return jsonify({
        'predictions': [
            {'item_name': 'Milk', 'avg_quantity': 2.5, 'months_data': 3},
            {'item_name': 'Bread', 'avg_quantity': 2, 'months_data': 3},
            {'item_name': 'Eggs', 'avg_quantity': 12, 'months_data': 3},
            {'item_name': 'Rice', 'avg_quantity': 2, 'months_data': 2}
        ]
    })

@app.route('/api/categories', methods=['GET'])
def get_categories():
    categories = [
        'Fruits', 'Vegetables', 'Dairy', 'Beverages', 'Snacks',
        'Household Supplies', 'Grains', 'Personal Care', 'Meat', 'Seafood', 'Other'
    ]
    return jsonify({'categories': categories})

@app.route('/api/user/profile', methods=['GET'])
@token_required
def get_profile():
    user_id = request.user_id
    for email, user in users.items():
        if user['id'] == user_id:
            return jsonify({'user': user})
    return jsonify({'error': 'User not found'}), 404

@app.route('/api/user/profile', methods=['PUT'])
@token_required
def update_profile():
    user_id = request.user_id
    data = request.get_json()
    name = data.get('name')
    
    for email, user in users.items():
        if user['id'] == user_id:
            user['name'] = name
            return jsonify({'message': 'Profile updated'})
    
    return jsonify({'error': 'User not found'}), 404

@app.route('/api/user/settings', methods=['GET'])
@token_required
def get_settings():
    user_id = request.user_id
    settings = user_settings.get(user_id, {'dark_mode': False, 'notifications_enabled': True})
    return jsonify({'settings': settings})

@app.route('/api/user/settings', methods=['PUT'])
@token_required
def update_settings():
    user_id = request.user_id
    data = request.get_json()
    
    if user_id not in user_settings:
        user_settings[user_id] = {}
    
    user_settings[user_id]['dark_mode'] = data.get('dark_mode', False)
    user_settings[user_id]['notifications_enabled'] = data.get('notifications_enabled', True)
    
    return jsonify({'message': 'Settings updated'})

if __name__ == '__main__':
    print("=" * 50)
    print("Smart Pantry & Grocery Planner API")
    print("=" * 50)
    print("Server running on: http://localhost:5000")
    print("")
    print("Test the API:")
    print("  GET  http://localhost:5000/api/categories")
    print("  POST http://localhost:5000/api/register")
    print("  POST http://localhost:5000/api/login")
    print("=" * 50)
    app.run(debug=True, port=5000)