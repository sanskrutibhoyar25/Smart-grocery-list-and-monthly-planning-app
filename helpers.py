"""
Helper functions for Smart Pantry application
"""

from datetime import datetime, timedelta
import json
from functools import wraps

def calculate_pantry_health(pantry_items, essential_items=None):
    """
    Calculate pantry health score based on available essential items
    
    Args:
        pantry_items: List of pantry item names
        essential_items: List of essential item names
    
    Returns:
        float: Health score (0-100)
    """
    if essential_items is None:
        essential_items = ['Rice', 'Bread', 'Milk', 'Eggs', 'Vegetables', 'Fruits']
    
    available = sum(1 for item in essential_items if item in pantry_items)
    score = (available / len(essential_items)) * 100
    
    return round(score, 2)

def get_expiry_status(expiry_date):
    """
    Get status of item based on expiry date
    
    Args:
        expiry_date: datetime.date object
    
    Returns:
        dict: Status information
    """
    if not expiry_date:
        return {'status': 'no_expiry', 'message': 'No expiry date', 'class': 'info'}
    
    today = datetime.now().date()
    days_until_expiry = (expiry_date - today).days
    
    if days_until_expiry < 0:
        return {'status': 'expired', 'message': 'Expired', 'class': 'danger'}
    elif days_until_expiry <= 3:
        return {'status': 'critical', 'message': f'Expires in {days_until_expiry} days', 'class': 'danger'}
    elif days_until_expiry <= 7:
        return {'status': 'warning', 'message': f'Expires in {days_until_expiry} days', 'class': 'warning'}
    else:
        return {'status': 'good', 'message': f'Expires in {days_until_expiry} days', 'class': 'success'}

def generate_grocery_suggestions(pantry_items, purchase_history, low_stock_threshold=0):
    """
    Generate smart grocery suggestions based on various factors
    
    Args:
        pantry_items: List of pantry items with quantities
        purchase_history: List of past purchases
        low_stock_threshold: Threshold for low stock alert
    
    Returns:
        list: Suggestions with priorities
    """
    suggestions = []
    
    # Check for low stock items
    for item in pantry_items:
        if item.get('quantity', 0) <= item.get('minimum_stock', low_stock_threshold):
            suggestions.append({
                'name': item['item_name'],
                'reason': f'Low stock: only {item["quantity"]} {item["unit"]} left',
                'priority': 'high'
            })
    
    # Add suggestions based on purchase frequency
    # (Implementation can be expanded)
    
    return suggestions

def format_currency(amount, currency='USD'):
    """Format amount as currency"""
    symbols = {'USD': '$', 'EUR': '€', 'GBP': '£', 'INR': '₹'}
    symbol = symbols.get(currency, '$')
    return f"{symbol}{amount:.2f}"

def validate_email(email):
    """Validate email format"""
    import re
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None

def sanitize_input(text):
    """Sanitize user input to prevent XSS"""
    import html
    return html.escape(str(text))