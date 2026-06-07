"""
Smart Pantry & Grocery Planner - Backend API
Complete Flask REST API with JWT authentication
"""

import os
import json
import datetime
import calendar
from datetime import datetime, timedelta
from functools import wraps
from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
import bcrypt
import mysql.connector
from mysql.connector import Error
#import pandas as pd
from io import BytesIO, StringIO
import re

app = Flask(__name__)
CORS(app, origins=["http://127.0.0.1:5500", "http://localhost:5500", "*"])

# Configuration
app.config['JWT_SECRET_KEY'] = 'smart-pantry-super-secret-key-2026'
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(days=7)
jwt = JWTManager(app)

# Database Configuration - Update these values
db_config = {
    'host': 'localhost',
    'database': 'smart_pantry',
    'user': 'root',
    'password': 'Sans_2006'  # Update with your MySQL password
}

def get_db_connection():
    """Create and return database connection"""
    try:
        conn = mysql.connector.connect(**db_config)
        return conn
    except Error as e:
        print(f"Database connection error: {e}")
        return None

def init_db():
    """Initialize database tables if they don't exist"""
    conn = get_db_connection()
    if not conn:
        print("Failed to connect to database. Please check your MySQL configuration.")
        return False
    
    cursor = conn.cursor()
    
    try:
        # Create users table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Create pantry table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS pantry (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                item_name VARCHAR(100) NOT NULL,
                category VARCHAR(50) NOT NULL,
                quantity DECIMAL(10,2) NOT NULL,
                unit VARCHAR(20) NOT NULL,
                minimum_stock DECIMAL(10,2) DEFAULT 0,
                expiry_date DATE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        ''')
        
        # Create grocery_list table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS grocery_list (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                item_name VARCHAR(100) NOT NULL,
                category VARCHAR(50) NOT NULL,
                status ENUM('pending', 'purchased') DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        ''')
        
        # Create budget table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS budget (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                month DATE NOT NULL,
                budget_amount DECIMAL(10,2) NOT NULL,
                spent_amount DECIMAL(10,2) DEFAULT 0,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                UNIQUE KEY unique_user_month (user_id, month)
            )
        ''')
        
        # Create purchase_history table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS purchase_history (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                item_name VARCHAR(100) NOT NULL,
                quantity DECIMAL(10,2) NOT NULL,
                price DECIMAL(10,2) NOT NULL,
                purchase_date DATE NOT NULL,
                category VARCHAR(50),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        ''')
        
        # Create meal_plans table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS meal_plans (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                day VARCHAR(20) NOT NULL,
                breakfast VARCHAR(200),
                lunch VARCHAR(200),
                dinner VARCHAR(200),
                week_start_date DATE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        ''')
        
        # Create user_settings table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS user_settings (
                user_id INT PRIMARY KEY,
                dark_mode BOOLEAN DEFAULT FALSE,
                notifications_enabled BOOLEAN DEFAULT TRUE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        ''')
        
        conn.commit()
        print("Database initialized successfully!")
        return True
    except Error as e:
        print(f"Database initialization error: {e}")
        return False
    finally:
        cursor.close()
        conn.close()

# ==================== AUTHENTICATION ROUTES ====================

@app.route('/api/register', methods=['POST'])
def register():
    """Register a new user"""
    data = request.get_json()
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    
    if not all([name, email, password]):
        return jsonify({'error': 'All fields are required'}), 400
    
    if len(password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400
    
    if not re.match(r'^[^@]+@[^@]+\.[^@]+$', email):
        return jsonify({'error': 'Invalid email format'}), 400
    
    hashed = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    cursor = conn.cursor()
    try:
        cursor.execute('INSERT INTO users (name, email, password) VALUES (%s, %s, %s)',
                      (name, email, hashed.decode('utf-8')))
        conn.commit()
        
        user_id = cursor.lastrowid
        cursor.execute('INSERT INTO user_settings (user_id) VALUES (%s)', (user_id,))
        conn.commit()
        
        return jsonify({'message': 'User registered successfully'}), 201
    except Error as e:
        if 'Duplicate entry' in str(e):
            return jsonify({'error': 'Email already exists'}), 409
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/login', methods=['POST'])
def login():
    """Login user and return JWT token"""
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')
    
    if not all([email, password]):
        return jsonify({'error': 'Email and password required'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute('SELECT * FROM users WHERE email = %s', (email,))
        user = cursor.fetchone()
        
        if not user:
            return jsonify({'error': 'Invalid credentials'}), 401
        
        if bcrypt.checkpw(password.encode('utf-8'), user['password'].encode('utf-8')):
            access_token = create_access_token(identity=user['id'])
            return jsonify({
                'token': access_token,
                'user': {
                    'id': user['id'],
                    'name': user['name'],
                    'email': user['email']
                }
            })
        
        return jsonify({'error': 'Invalid credentials'}), 401
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/verify', methods=['GET'])
@jwt_required()
def verify_token():
    """Verify JWT token and return user info"""
    user_id = get_jwt_identity()
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute('SELECT id, name, email FROM users WHERE id = %s', (user_id,))
        user = cursor.fetchone()
        if user:
            return jsonify({'user': user})
        return jsonify({'error': 'User not found'}), 404
    finally:
        cursor.close()
        conn.close()

@app.route('/api/user/profile', methods=['GET', 'PUT'])
@jwt_required()
def user_profile():
    """Get or update user profile"""
    user_id = get_jwt_identity()
    conn = get_db_connection()
    
    if request.method == 'GET':
        cursor = conn.cursor(dictionary=True)
        try:
            cursor.execute('SELECT id, name, email, created_at FROM users WHERE id = %s', (user_id,))
            user = cursor.fetchone()
            return jsonify({'user': user})
        finally:
            cursor.close()
            conn.close()
    
    elif request.method == 'PUT':
        data = request.get_json()
        name = data.get('name')
        
        cursor = conn.cursor()
        try:
            cursor.execute('UPDATE users SET name = %s WHERE id = %s', (name, user_id))
            conn.commit()
            return jsonify({'message': 'Profile updated successfully'})
        finally:
            cursor.close()
            conn.close()

@app.route('/api/user/settings', methods=['GET', 'PUT'])
@jwt_required()
def user_settings():
    """Get or update user settings"""
    user_id = get_jwt_identity()
    conn = get_db_connection()
    
    if request.method == 'GET':
        cursor = conn.cursor(dictionary=True)
        try:
            cursor.execute('SELECT * FROM user_settings WHERE user_id = %s', (user_id,))
            settings = cursor.fetchone()
            if not settings:
                cursor.execute('INSERT INTO user_settings (user_id) VALUES (%s)', (user_id,))
                conn.commit()
                cursor.execute('SELECT * FROM user_settings WHERE user_id = %s', (user_id,))
                settings = cursor.fetchone()
            return jsonify({'settings': settings})
        finally:
            cursor.close()
            conn.close()
    
    elif request.method == 'PUT':
        data = request.get_json()
        dark_mode = data.get('dark_mode')
        notifications_enabled = data.get('notifications_enabled')
        
        cursor = conn.cursor()
        try:
            cursor.execute('''
                UPDATE user_settings 
                SET dark_mode = %s, notifications_enabled = %s 
                WHERE user_id = %s
            ''', (dark_mode, notifications_enabled, user_id))
            conn.commit()
            return jsonify({'message': 'Settings updated successfully'})
        finally:
            cursor.close()
            conn.close()

# ==================== PANTRY MANAGEMENT ====================

@app.route('/api/pantry', methods=['GET'])
@jwt_required()
def get_pantry():
    """Get all pantry items for the user"""
    user_id = get_jwt_identity()
    category = request.args.get('category')
    search = request.args.get('search')
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        query = 'SELECT * FROM pantry WHERE user_id = %s'
        params = [user_id]
        
        if category and category != 'all':
            query += ' AND category = %s'
            params.append(category)
        
        if search:
            query += ' AND item_name LIKE %s'
            params.append(f'%{search}%')
        
        query += ' ORDER BY expiry_date ASC, item_name ASC'
        
        cursor.execute(query, params)
        items = cursor.fetchall()
        
        # Format dates
        for item in items:
            if item['expiry_date']:
                item['expiry_date'] = str(item['expiry_date'])
        
        return jsonify({'items': items})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/pantry', methods=['POST'])
@jwt_required()
def add_pantry_item():
    """Add new item to pantry"""
    user_id = get_jwt_identity()
    data = request.get_json()
    
    required_fields = ['item_name', 'category', 'quantity', 'unit']
    if not all(field in data for field in required_fields):
        return jsonify({'error': 'Missing required fields'}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            INSERT INTO pantry (user_id, item_name, category, quantity, unit, minimum_stock, expiry_date)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        ''', (
            user_id,
            data['item_name'],
            data['category'],
            data['quantity'],
            data['unit'],
            data.get('minimum_stock', 0),
            data.get('expiry_date')
        ))
        conn.commit()
        
        return jsonify({
            'message': 'Item added successfully',
            'id': cursor.lastrowid
        }), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/pantry/<int:item_id>', methods=['PUT'])
@jwt_required()
def update_pantry_item(item_id):
    """Update pantry item"""
    user_id = get_jwt_identity()
    data = request.get_json()
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # Verify ownership
        cursor.execute('SELECT id FROM pantry WHERE id = %s AND user_id = %s', (item_id, user_id))
        if not cursor.fetchone():
            return jsonify({'error': 'Item not found'}), 404
        
        cursor.execute('''
            UPDATE pantry 
            SET item_name = %s, category = %s, quantity = %s, unit = %s, 
                minimum_stock = %s, expiry_date = %s
            WHERE id = %s AND user_id = %s
        ''', (
            data['item_name'],
            data['category'],
            data['quantity'],
            data['unit'],
            data.get('minimum_stock', 0),
            data.get('expiry_date'),
            item_id,
            user_id
        ))
        conn.commit()
        
        return jsonify({'message': 'Item updated successfully'})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/pantry/<int:item_id>', methods=['DELETE'])
@jwt_required()
def delete_pantry_item(item_id):
    """Delete pantry item"""
    user_id = get_jwt_identity()
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('DELETE FROM pantry WHERE id = %s AND user_id = %s', (item_id, user_id))
        conn.commit()
        
        if cursor.rowcount == 0:
            return jsonify({'error': 'Item not found'}), 404
        
        return jsonify({'message': 'Item deleted successfully'})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/pantry/stock/<int:item_id>', methods=['PATCH'])
@jwt_required()
def update_stock(item_id):
    """Update only stock quantity"""
    user_id = get_jwt_identity()
    data = request.get_json()
    new_quantity = data.get('quantity')
    
    if new_quantity is None:
        return jsonify({'error': 'Quantity required'}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            UPDATE pantry SET quantity = %s 
            WHERE id = %s AND user_id = %s
        ''', (new_quantity, item_id, user_id))
        conn.commit()
        
        return jsonify({'message': 'Stock updated successfully'})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ==================== GROCERY LIST ====================

@app.route('/api/grocery', methods=['GET'])
@jwt_required()
def get_grocery_list():
    """Get grocery list items"""
    user_id = get_jwt_identity()
    status = request.args.get('status', 'pending')
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        cursor.execute('''
            SELECT * FROM grocery_list 
            WHERE user_id = %s AND status = %s 
            ORDER BY created_at DESC
        ''', (user_id, status))
        items = cursor.fetchall()
        
        return jsonify({'items': items})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/grocery', methods=['POST'])
@jwt_required()
def add_grocery_item():
    """Add item to grocery list"""
    user_id = get_jwt_identity()
    data = request.get_json()
    
    required_fields = ['item_name', 'category']
    if not all(field in data for field in required_fields):
        return jsonify({'error': 'Missing required fields'}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # Check if item already exists in pending list
        cursor.execute('''
            SELECT id FROM grocery_list 
            WHERE user_id = %s AND item_name = %s AND status = 'pending'
        ''', (user_id, data['item_name']))
        
        if cursor.fetchone():
            return jsonify({'error': 'Item already in grocery list'}), 409
        
        cursor.execute('''
            INSERT INTO grocery_list (user_id, item_name, category, status)
            VALUES (%s, %s, %s, 'pending')
        ''', (user_id, data['item_name'], data['category']))
        conn.commit()
        
        return jsonify({
            'message': 'Item added to grocery list',
            'id': cursor.lastrowid
        }), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/grocery/<int:item_id>', methods=['PUT'])
@jwt_required()
def update_grocery_item(item_id):
    """Mark grocery item as purchased or update"""
    user_id = get_jwt_identity()
    data = request.get_json()
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        if data.get('status') == 'purchased':
            # Get item details before moving to purchase history
            cursor.execute('''
                SELECT item_name, category FROM grocery_list 
                WHERE id = %s AND user_id = %s
            ''', (item_id, user_id))
            item = cursor.fetchone()
            
            if item:
                # Add to purchase history
                cursor.execute('''
                    INSERT INTO purchase_history (user_id, item_name, quantity, price, purchase_date, category)
                    VALUES (%s, %s, %s, %s, %s, %s)
                ''', (user_id, item[0], 1, data.get('price', 0), datetime.now().date(), item[1]))
        
        cursor.execute('''
            UPDATE grocery_list SET status = %s 
            WHERE id = %s AND user_id = %s
        ''', (data.get('status', 'purchased'), item_id, user_id))
        conn.commit()
        
        return jsonify({'message': 'Grocery item updated'})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/grocery/<int:item_id>', methods=['DELETE'])
@jwt_required()
def delete_grocery_item(item_id):
    """Delete grocery item"""
    user_id = get_jwt_identity()
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('DELETE FROM grocery_list WHERE id = %s AND user_id = %s', (item_id, user_id))
        conn.commit()
        
        return jsonify({'message': 'Item deleted successfully'})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/grocery/suggestions', methods=['GET'])
@jwt_required()
def get_grocery_suggestions():
    """Generate smart grocery suggestions based on pantry stock and purchase history"""
    user_id = get_jwt_identity()
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    suggestions = []
    
    try:
        # 1. Low stock items from pantry
        cursor.execute('''
            SELECT item_name, category, quantity, minimum_stock 
            FROM pantry 
            WHERE user_id = %s AND quantity <= minimum_stock AND minimum_stock > 0
        ''', (user_id,))
        low_stock = cursor.fetchall()
        
        for item in low_stock:
            suggestions.append({
                'item_name': item['item_name'],
                'category': item['category'],
                'reason': f'Low stock: only {item["quantity"]} left',
                'priority': 'high'
            })
        
        # 2. Frequent purchases that are not in pantry
        cursor.execute('''
            SELECT item_name, category, COUNT(*) as purchase_count
            FROM purchase_history 
            WHERE user_id = %s 
            GROUP BY item_name, category
            ORDER BY purchase_count DESC
            LIMIT 10
        ''', (user_id,))
        frequent = cursor.fetchall()
        
        for item in frequent:
            # Check if item exists in pantry
            cursor.execute('SELECT id FROM pantry WHERE user_id = %s AND item_name = %s', 
                          (user_id, item['item_name']))
            if not cursor.fetchone():
                suggestions.append({
                    'item_name': item['item_name'],
                    'category': item['category'],
                    'reason': f'Frequently purchased ({item["purchase_count"]} times)',
                    'priority': 'medium'
                })
        
        return jsonify({'suggestions': suggestions[:15]})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ==================== BUDGET MANAGEMENT ====================

@app.route('/api/budget', methods=['GET'])
@jwt_required()
def get_budget():
    """Get budget for current month"""
    user_id = get_jwt_identity()
    month = request.args.get('month', datetime.now().strftime('%Y-%m-01'))
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        cursor.execute('''
            SELECT * FROM budget 
            WHERE user_id = %s AND month = %s
        ''', (user_id, month))
        budget = cursor.fetchone()
        
        if not budget:
            # Create default budget if not exists
            budget = {
                'budget_amount': 0,
                'spent_amount': 0,
                'month': month
            }
        
        # Calculate remaining
        budget['remaining'] = budget['budget_amount'] - budget['spent_amount']
        budget['utilization'] = (budget['spent_amount'] / budget['budget_amount'] * 100) if budget['budget_amount'] > 0 else 0
        
        return jsonify({'budget': budget})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/budget', methods=['POST', 'PUT'])
@jwt_required()
def set_budget():
    """Set or update monthly budget"""
    user_id = get_jwt_identity()
    data = request.get_json()
    
    month = data.get('month', datetime.now().strftime('%Y-%m-01'))
    budget_amount = data.get('budget_amount')
    
    if budget_amount is None:
        return jsonify({'error': 'Budget amount required'}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            INSERT INTO budget (user_id, month, budget_amount) 
            VALUES (%s, %s, %s)
            ON DUPLICATE KEY UPDATE budget_amount = %s
        ''', (user_id, month, budget_amount, budget_amount))
        conn.commit()
        
        return jsonify({'message': 'Budget set successfully'})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/budget/expense', methods=['POST'])
@jwt_required()
def add_expense():
    """Record an expense and update spent amount"""
    user_id = get_jwt_identity()
    data = request.get_json()
    
    amount = data.get('amount')
    category = data.get('category')
    description = data.get('description', '')
    
    if not amount:
        return jsonify({'error': 'Amount required'}), 400
    
    current_month = datetime.now().strftime('%Y-%m-01')
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # Update spent amount in budget
        cursor.execute('''
            UPDATE budget SET spent_amount = spent_amount + %s 
            WHERE user_id = %s AND month = %s
        ''', (amount, user_id, current_month))
        
        if cursor.rowcount == 0:
            # Create budget record if doesn't exist
            cursor.execute('''
                INSERT INTO budget (user_id, month, budget_amount, spent_amount) 
                VALUES (%s, %s, 0, %s)
            ''', (user_id, current_month, amount))
        
        conn.commit()
        
        return jsonify({'message': 'Expense recorded'})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/budget/history', methods=['GET'])
@jwt_required()
def get_budget_history():
    """Get budget history for last 6 months"""
    user_id = get_jwt_identity()
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        cursor.execute('''
            SELECT month, budget_amount, spent_amount 
            FROM budget 
            WHERE user_id = %s 
            ORDER BY month DESC 
            LIMIT 6
        ''', (user_id,))
        history = cursor.fetchall()
        
        return jsonify({'history': history})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ==================== PURCHASE HISTORY ====================

@app.route('/api/purchases', methods=['GET'])
@jwt_required()
def get_purchases():
    """Get purchase history"""
    user_id = get_jwt_identity()
    limit = request.args.get('limit', 50)
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        cursor.execute('''
            SELECT * FROM purchase_history 
            WHERE user_id = %s 
            ORDER BY purchase_date DESC 
            LIMIT %s
        ''', (user_id, int(limit)))
        purchases = cursor.fetchall()
        
        for purchase in purchases:
            purchase['purchase_date'] = str(purchase['purchase_date'])
        
        return jsonify({'purchases': purchases})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/purchases', methods=['POST'])
@jwt_required()
def add_purchase():
    """Add purchase record"""
    user_id = get_jwt_identity()
    data = request.get_json()
    
    required_fields = ['item_name', 'quantity', 'price', 'purchase_date']
    if not all(field in data for field in required_fields):
        return jsonify({'error': 'Missing required fields'}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            INSERT INTO purchase_history (user_id, item_name, quantity, price, purchase_date, category)
            VALUES (%s, %s, %s, %s, %s, %s)
        ''', (
            user_id,
            data['item_name'],
            data['quantity'],
            data['price'],
            data['purchase_date'],
            data.get('category', 'Other')
        ))
        conn.commit()
        
        return jsonify({'message': 'Purchase recorded', 'id': cursor.lastrowid}), 201
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ==================== MEAL PLANNER ====================

@app.route('/api/meals', methods=['GET'])
@jwt_required()
def get_meal_plans():
    """Get meal plans for current week"""
    user_id = get_jwt_identity()
    week_start = request.args.get('week_start')
    
    if not week_start:
        # Get current week's Monday
        today = datetime.now().date()
        week_start = (today - timedelta(days=today.weekday())).strftime('%Y-%m-%d')
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        cursor.execute('''
            SELECT * FROM meal_plans 
            WHERE user_id = %s AND week_start_date = %s
            ORDER BY FIELD(day, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
        ''', (user_id, week_start))
        meals = cursor.fetchall()
        
        # Fill missing days
        days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        existing_days = {m['day']: m for m in meals}
        
        complete_meals = []
        for day in days:
            if day in existing_days:
                complete_meals.append(existing_days[day])
            else:
                complete_meals.append({
                    'id': None,
                    'day': day,
                    'breakfast': '',
                    'lunch': '',
                    'dinner': '',
                    'week_start_date': week_start
                })
        
        return jsonify({'meals': complete_meals, 'week_start': week_start})
    except Error as e:
        return jsonify({'error': str(e)}), 500 
    finally:
        cursor.close()
        conn.close()

@app.route('/api/meals', methods=['POST'])
@jwt_required()
def save_meal_plan():
    """Save or update meal plan"""
    user_id = get_jwt_identity()
    data = request.get_json()
    
    day = data.get('day')
    breakfast = data.get('breakfast', '')
    lunch = data.get('lunch', '')
    dinner = data.get('dinner', '')
    week_start = data.get('week_start', datetime.now().strftime('%Y-%m-%d'))
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            INSERT INTO meal_plans (user_id, day, breakfast, lunch, dinner, week_start_date)
            VALUES (%s, %s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE 
            breakfast = VALUES(breakfast), lunch = VALUES(lunch), dinner = VALUES(dinner)
        ''', (user_id, day, breakfast, lunch, dinner, week_start))
        conn.commit()
        
        return jsonify({'message': 'Meal plan saved'})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ==================== REPORTS & ANALYTICS ====================

@app.route('/api/reports/dashboard', methods=['GET'])
@jwt_required()
def get_dashboard_data():
    """Get all dashboard metrics"""
    user_id = get_jwt_identity()
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        result = {}
        
        # 1. Budget Summary
        current_month = datetime.now().strftime('%Y-%m-01')
        cursor.execute('''
            SELECT budget_amount, spent_amount 
            FROM budget WHERE user_id = %s AND month = %s
        ''', (user_id, current_month))
        budget = cursor.fetchone()
        
        if budget:
            result['budget'] = {
                'total': float(budget['budget_amount']),
                'spent': float(budget['spent_amount']),
                'remaining': float(budget['budget_amount'] - budget['spent_amount'])
            }
        else:
            result['budget'] = {'total': 0, 'spent': 0, 'remaining': 0}
        
        # 2. Pantry Summary
        cursor.execute('SELECT COUNT(*) as total FROM pantry WHERE user_id = %s', (user_id,))
        result['pantry_total'] = cursor.fetchone()['total']
        
        # 3. Low Stock Items
        cursor.execute('''
            SELECT COUNT(*) as count FROM pantry 
            WHERE user_id = %s AND quantity <= minimum_stock AND minimum_stock > 0
        ''', (user_id,))
        result['low_stock_count'] = cursor.fetchone()['count']
        
        # 4. Expiring Soon (within 7 days)
        cursor.execute('''
            SELECT COUNT(*) as count FROM pantry 
            WHERE user_id = %s AND expiry_date IS NOT NULL 
            AND expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
        ''', (user_id,))
        result['expiring_count'] = cursor.fetchone()['count']
        
        # 5. Pantry Health Score
        essential_items = ['Rice', 'Bread', 'Milk', 'Eggs', 'Vegetables', 'Fruits']
        cursor.execute('''
            SELECT COUNT(DISTINCT item_name) as count FROM pantry 
            WHERE user_id = %s AND item_name IN ({})
        '''.format(','.join(['%s'] * len(essential_items))), [user_id] + essential_items)
        available = cursor.fetchone()['count']
        result['health_score'] = round((available / len(essential_items)) * 100, 1)
        
        # 6. Monthly Spending Chart Data (last 6 months)
        months = []
        amounts = []
        for i in range(5, -1, -1):
            month_date = datetime.now().replace(day=1) - timedelta(days=30*i)
            month_str = month_date.strftime('%Y-%m-01')
            month_name = month_date.strftime('%b')
            
            cursor.execute('''
                SELECT spent_amount FROM budget 
                WHERE user_id = %s AND month = %s
            ''', (user_id, month_str))
            spent = cursor.fetchone()
            months.append(month_name)
            amounts.append(float(spent['spent_amount']) if spent else 0)
        
        result['spending_chart'] = {
            'labels': months,
            'data': amounts
        }
        
        return jsonify(result)
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/reports/category-spending', methods=['GET'])
@jwt_required()
def get_category_spending():
    """Get spending by category for current month"""
    user_id = get_jwt_identity()
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        cursor.execute('''
            SELECT category, SUM(price * quantity) as total
            FROM purchase_history 
            WHERE user_id = %s AND MONTH(purchase_date) = MONTH(CURDATE()) 
            AND YEAR(purchase_date) = YEAR(CURDATE())
            GROUP BY category
            ORDER BY total DESC
        ''', (user_id,))
        spending = cursor.fetchall()
        
        return jsonify({'categories': spending})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/reports/most-purchased', methods=['GET'])
@jwt_required()
def get_most_purchased():
    """Get most purchased items"""
    user_id = get_jwt_identity()
    limit = request.args.get('limit', 10)
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        cursor.execute('''
            SELECT item_name, category, SUM(quantity) as total_quantity, COUNT(*) as purchase_count
            FROM purchase_history 
            WHERE user_id = %s 
            GROUP BY item_name, category
            ORDER BY total_quantity DESC
            LIMIT %s
        ''', (user_id, int(limit)))
        items = cursor.fetchall()
        
        return jsonify({'items': items})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/reports/monthly-prediction', methods=['GET'])
@jwt_required()
def get_monthly_prediction():
    """Predict next month's grocery requirements"""
    user_id = get_jwt_identity()
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        # Get last 3 months of purchases for each item
        cursor.execute('''
            SELECT item_name, 
                   AVG(quantity) as avg_quantity,
                   COUNT(*) as months_data
            FROM purchase_history 
            WHERE user_id = %s 
            AND purchase_date >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)
            GROUP BY item_name
            HAVING months_data >= 2
            ORDER BY avg_quantity DESC
            LIMIT 20
        ''', (user_id,))
        predictions = cursor.fetchall()
        
        for pred in predictions:
            pred['avg_quantity'] = round(pred['avg_quantity'], 2)
        
        return jsonify({'predictions': predictions})
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/reports/export/purchases', methods=['GET'])
@jwt_required()
def export_purchases():
    """Export purchase history to Excel"""
    user_id = get_jwt_identity()
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        cursor.execute('''
            SELECT item_name, quantity, price, purchase_date, category
            FROM purchase_history 
            WHERE user_id = %s 
            ORDER BY purchase_date DESC
        ''', (user_id,))
        purchases = cursor.fetchall()
        
        df = pd.DataFrame(purchases)
        output = BytesIO()
        
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, sheet_name='Purchase History', index=False)
        
        output.seek(0)
        
        return send_file(
            output,
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            as_attachment=True,
            download_name=f'purchase_history_{datetime.now().strftime("%Y%m%d")}.xlsx'
        )
    except Error as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ==================== CATEGORIES ====================

@app.route('/api/categories', methods=['GET'])
def get_categories():
    """Get all available categories"""
    categories = [
        'Fruits', 'Vegetables', 'Dairy', 'Beverages', 'Snacks',
        'Household Supplies', 'Grains', 'Personal Care', 'Meat', 'Seafood', 'Other'
    ]
    return jsonify({'categories': categories})

# ==================== START APPLICATION ====================

if __name__ == '__main__':
    # Initialize database
    if init_db():
        print("=" * 50)
        print("Smart Pantry & Grocery Planner API")
        print("=" * 50)
        print("Server running on: http://localhost:5000")
        print("API endpoints ready:")
        print("  POST /api/register - Register new user")
        print("  POST /api/login - Login user")
        print("  GET  /api/pantry - Get pantry items")
        print("  GET  /api/grocery - Get grocery list")
        print("  GET  /api/budget - Get budget")
        print("  GET  /api/reports/dashboard - Dashboard data")
        print("=" * 50)
        app.run(debug=True, port=5000)
    else:
        print("Failed to initialize database. Please check MySQL connection.")