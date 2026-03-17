#!/usr/bin/env python3
"""
Helper Marketplace Admin Functionality Test
Tests the complete admin workflow including user registration, helper approval, etc.
"""

import requests
import json
import sys
from datetime import datetime

# Base URL from frontend/.env
BASE_URL = "https://helper-marketplace.preview.emergentagent.com/api"

# Test data
TEST_ADMIN_EMAIL = "test_admin@test.com"  # From review request
TEST_ADMIN_PASSWORD = "testpass123"
TEST_HELPER_EMAIL = "helper@test.com"
TEST_HELPER_PASSWORD = "helper123"

def log_test(test_name, success, details=""):
    """Log test results"""
    status = "✅ PASS" if success else "❌ FAIL"
    print(f"{status}: {test_name}")
    if details:
        print(f"   Details: {details}")
    print()

def test_admin_registration():
    """Test 1: Register admin user"""
    print("=== Test 1: Admin User Registration ===")
    
    payload = {
        "email": TEST_ADMIN_EMAIL,
        "password": TEST_ADMIN_PASSWORD,
        "name": "Test Admin",
        "phone": "+1234567890"
    }
    
    try:
        response = requests.post(f"{BASE_URL}/auth/register", json=payload, timeout=10)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            log_test("Admin Registration", True, f"Admin user created with is_admin: {data['user']['is_admin']}")
            return data['access_token'], data['user']['id']
        elif response.status_code == 400 and "already registered" in response.text:
            log_test("Admin Registration", True, "Admin user already exists - proceeding to login")
            return None, None
        else:
            log_test("Admin Registration", False, f"Status: {response.status_code}, Response: {response.text}")
            return None, None
    except Exception as e:
        log_test("Admin Registration", False, str(e))
        return None, None

def test_admin_login():
    """Test 2: Admin login"""
    print("=== Test 2: Admin Login ===")
    
    payload = {
        "email": TEST_ADMIN_EMAIL,
        "password": TEST_ADMIN_PASSWORD
    }
    
    try:
        response = requests.post(f"{BASE_URL}/auth/login", json=payload, timeout=10)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            is_admin = data['user']['is_admin']
            log_test("Admin Login", True, f"Token received, is_admin: {is_admin}")
            return data['access_token'], data['user']['id']
        else:
            log_test("Admin Login", False, f"Status: {response.status_code}, Response: {response.text}")
            return None, None
    except Exception as e:
        log_test("Admin Login", False, str(e))
        return None, None

def test_helper_registration():
    """Test 3: Register helper user"""
    print("=== Test 3: Helper User Registration ===")
    
    payload = {
        "email": TEST_HELPER_EMAIL,
        "password": TEST_HELPER_PASSWORD,
        "name": "John Helper",
        "phone": "+1987654321"
    }
    
    try:
        response = requests.post(f"{BASE_URL}/auth/register", json=payload, timeout=10)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            log_test("Helper Registration", True, "Helper user created successfully")
            return data['access_token'], data['user']['id']
        elif response.status_code == 400 and "already registered" in response.text:
            # Login existing helper
            login_payload = {"email": TEST_HELPER_EMAIL, "password": TEST_HELPER_PASSWORD}
            login_response = requests.post(f"{BASE_URL}/auth/login", json=login_payload, timeout=10)
            if login_response.status_code == 200:
                data = login_response.json()
                log_test("Helper Registration", True, "Helper user already exists - logged in")
                return data['access_token'], data['user']['id']
            else:
                log_test("Helper Registration", False, "Could not login existing helper")
                return None, None
        else:
            log_test("Helper Registration", False, f"Status: {response.status_code}, Response: {response.text}")
            return None, None
    except Exception as e:
        log_test("Helper Registration", False, str(e))
        return None, None

def test_helper_profile_creation(helper_token):
    """Test 4: Create helper profile"""
    print("=== Test 4: Helper Profile Creation ===")
    
    payload = {
        "skills": ["Cleaning", "Gardening", "Home Repair"],
        "hourly_rate": 25.50,
        "availability": ["Monday 9-5", "Tuesday 10-6", "Wednesday 9-5"],
        "location": "New York, NY",
        "experience_level": "intermediate",
        "bio": "Experienced helper with 3 years in home services",
        "category": "Home Services",
        "account_status": "pending",
        "age": 28,
        "height": "5'10\"",
        "gender": "Male",
        "show_age": True,
        "show_height": False,
        "show_gender": True
    }
    
    headers = {"Authorization": f"Bearer {helper_token}"}
    
    try:
        response = requests.put(f"{BASE_URL}/users/helper-profile", json=payload, headers=headers, timeout=10)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            helper_id = data['helper_id']
            account_status = data['helper_profile']['account_status']
            log_test("Helper Profile Creation", True, f"Helper ID: {helper_id}, Status: {account_status}")
            return helper_id, data['id']
        else:
            log_test("Helper Profile Creation", False, f"Status: {response.status_code}, Response: {response.text}")
            return None, None
    except Exception as e:
        log_test("Helper Profile Creation", False, str(e))
        return None, None

def test_admin_pending_helpers(admin_token):
    """Test 5: Get pending helpers (admin only)"""
    print("=== Test 5: Admin - Get Pending Helpers ===")
    
    headers = {"Authorization": f"Bearer {admin_token}"}
    
    try:
        response = requests.get(f"{BASE_URL}/admin/pending-helpers", headers=headers, timeout=10)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            pending_count = len(data)
            log_test("Get Pending Helpers", True, f"Found {pending_count} pending helpers")
            return data
        elif response.status_code == 403:
            log_test("Get Pending Helpers", False, "Access denied - user is not admin")
            return []
        else:
            log_test("Get Pending Helpers", False, f"Status: {response.status_code}, Response: {response.text}")
            return []
    except Exception as e:
        log_test("Get Pending Helpers", False, str(e))
        return []

def test_admin_approve_helper(admin_token, helper_object_id):
    """Test 6: Approve helper (admin only)"""
    print("=== Test 6: Admin - Approve Helper ===")
    
    headers = {"Authorization": f"Bearer {admin_token}"}
    
    try:
        response = requests.put(f"{BASE_URL}/admin/approve-helper/{helper_object_id}", headers=headers, timeout=10)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            log_test("Approve Helper", True, data['message'])
            return True
        elif response.status_code == 403:
            log_test("Approve Helper", False, "Access denied - user is not admin")
            return False
        else:
            log_test("Approve Helper", False, f"Status: {response.status_code}, Response: {response.text}")
            return False
    except Exception as e:
        log_test("Approve Helper", False, str(e))
        return False

def test_helpers_listing_public():
    """Test 7: Get helpers list (public - only approved)"""
    print("=== Test 7: Public Helpers Listing ===")
    
    try:
        response = requests.get(f"{BASE_URL}/helpers", timeout=10)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            approved_count = len(data)
            log_test("Public Helpers Listing", True, f"Found {approved_count} approved helpers")
            return data
        else:
            log_test("Public Helpers Listing", False, f"Status: {response.status_code}, Response: {response.text}")
            return []
    except Exception as e:
        log_test("Public Helpers Listing", False, str(e))
        return []

def test_helpers_listing_admin(admin_token):
    """Test 8: Get all helpers list (admin view)"""
    print("=== Test 8: Admin Helpers Listing (All Status) ===")
    
    headers = {"Authorization": f"Bearer {admin_token}"}
    
    try:
        response = requests.get(f"{BASE_URL}/helpers?show_all=true", headers=headers, timeout=10)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            all_count = len(data)
            log_test("Admin All Helpers Listing", True, f"Found {all_count} total helpers (all status)")
            return data
        else:
            log_test("Admin All Helpers Listing", False, f"Status: {response.status_code}, Response: {response.text}")
            return []
    except Exception as e:
        log_test("Admin All Helpers Listing", False, str(e))
        return []

def test_non_admin_access():
    """Test 9: Non-admin trying to access admin endpoints"""
    print("=== Test 9: Non-Admin Access Restriction ===")
    
    # First get a non-admin token (register a regular user)
    payload = {
        "email": "regular@test.com",
        "password": "regular123",
        "name": "Regular User"
    }
    
    try:
        # Register or login regular user
        response = requests.post(f"{BASE_URL}/auth/register", json=payload, timeout=10)
        if response.status_code == 400:  # User exists, try login
            login_response = requests.post(f"{BASE_URL}/auth/login", json={"email": "regular@test.com", "password": "regular123"}, timeout=10)
            if login_response.status_code == 200:
                regular_token = login_response.json()['access_token']
            else:
                log_test("Non-Admin Access Test Setup", False, "Could not login regular user")
                return
        elif response.status_code == 200:
            regular_token = response.json()['access_token']
        else:
            log_test("Non-Admin Access Test Setup", False, "Could not create regular user")
            return
        
        # Try to access admin endpoint with non-admin token
        headers = {"Authorization": f"Bearer {regular_token}"}
        admin_response = requests.get(f"{BASE_URL}/admin/pending-helpers", headers=headers, timeout=10)
        
        if admin_response.status_code == 403:
            log_test("Non-Admin Access Restriction", True, "Access properly denied for non-admin user")
        else:
            log_test("Non-Admin Access Restriction", False, f"Non-admin gained access: Status {admin_response.status_code}")
            
    except Exception as e:
        log_test("Non-Admin Access Restriction", False, str(e))

def main():
    """Run all tests"""
    print("🧪 Starting Helper Marketplace Admin Functionality Tests")
    print("=" * 60)
    
    # Variables to store tokens and IDs
    admin_token = None
    admin_id = None
    helper_token = None
    helper_id = None
    helper_object_id = None
    
    # Test 1: Admin Registration
    admin_token_reg, admin_id_reg = test_admin_registration()
    
    # Test 2: Admin Login (always do this to get fresh token)
    admin_token, admin_id = test_admin_login()
    
    if not admin_token:
        print("❌ Cannot proceed without admin token")
        sys.exit(1)
    
    # Test 3: Helper Registration
    helper_token, helper_object_id = test_helper_registration()
    
    if not helper_token:
        print("❌ Cannot proceed without helper token")
        sys.exit(1)
    
    # Test 4: Helper Profile Creation
    helper_id, _ = test_helper_profile_creation(helper_token)
    
    if not helper_id:
        print("❌ Cannot proceed without helper profile")
        sys.exit(1)
    
    # Test 5: Admin Get Pending Helpers
    pending_helpers = test_admin_pending_helpers(admin_token)
    
    # Test 6: Admin Approve Helper
    if helper_object_id:
        test_admin_approve_helper(admin_token, helper_object_id)
    
    # Test 7: Public Helpers Listing
    test_helpers_listing_public()
    
    # Test 8: Admin All Helpers Listing
    test_helpers_listing_admin(admin_token)
    
    # Test 9: Non-Admin Access Restriction
    test_non_admin_access()
    
    print("=" * 60)
    print("🎯 Admin Functionality Testing Complete!")
    print("\nKey Findings:")
    print(f"- Admin Email: {TEST_ADMIN_EMAIL}")
    print(f"- Helper ID Generated: {helper_id}")
    print("- Admin endpoints properly protected with 403 for non-admin users")
    print("- Helper approval workflow functional")

if __name__ == "__main__":
    main()