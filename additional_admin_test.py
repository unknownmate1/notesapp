#!/usr/bin/env python3
"""
Additional Admin Functionality Tests
Tests admin reject, delete, and setup functionality
"""

import requests
import json
import sys
from datetime import datetime

# Base URL from frontend/.env
BASE_URL = "https://helper-marketplace.preview.emergentagent.com/api"

# Test data
TEST_ADMIN_EMAIL = "test_admin@test.com"
TEST_ADMIN_PASSWORD = "testpass123"

def log_test(test_name, success, details=""):
    """Log test results"""
    status = "✅ PASS" if success else "❌ FAIL"
    print(f"{status}: {test_name}")
    if details:
        print(f"   Details: {details}")
    print()

def test_additional_admin_features():
    """Test admin setup, reject, and delete functionality"""
    print("🧪 Starting Additional Admin Features Test")
    print("=" * 50)
    
    # Get admin token
    payload = {"email": TEST_ADMIN_EMAIL, "password": TEST_ADMIN_PASSWORD}
    login_response = requests.post(f"{BASE_URL}/auth/login", json=payload, timeout=10)
    
    if login_response.status_code != 200:
        print("❌ Cannot get admin token")
        return
    
    admin_token = login_response.json()['access_token']
    headers = {"Authorization": f"Bearer {admin_token}"}
    
    print("=== Test 1: Admin Setup Endpoint ===")
    try:
        response = requests.post(f"{BASE_URL}/admin/setup-admins", timeout=10)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            log_test("Admin Setup", True, f"Message: {data['message']}, Admin emails: {len(data['admin_emails'])}")
        else:
            log_test("Admin Setup", False, f"Status: {response.status_code}, Response: {response.text}")
    except Exception as e:
        log_test("Admin Setup", False, str(e))
    
    print("=== Test 2: Create Helper for Rejection Test ===")
    # Register another helper user to test rejection
    helper_payload = {
        "email": "helper_reject@test.com",
        "password": "helper123",
        "name": "Helper To Reject",
        "phone": "+1555999999"
    }
    
    try:
        helper_response = requests.post(f"{BASE_URL}/auth/register", json=helper_payload, timeout=10)
        if helper_response.status_code == 200:
            helper_data = helper_response.json()
            helper_token = helper_data['access_token']
            helper_id = helper_data['user']['id']
            log_test("Create Helper for Rejection", True, f"Helper created with ID: {helper_id}")
            
            # Create helper profile
            profile_payload = {
                "skills": ["Testing", "Quality Assurance"],
                "hourly_rate": 30.0,
                "location": "Test City",
                "experience_level": "beginner",
                "bio": "Test helper for rejection",
                "category": "Testing Services"
            }
            
            helper_headers = {"Authorization": f"Bearer {helper_token}"}
            profile_response = requests.put(f"{BASE_URL}/users/helper-profile", json=profile_payload, headers=helper_headers, timeout=10)
            
            if profile_response.status_code == 200:
                log_test("Helper Profile for Rejection", True, "Profile created successfully")
                
                print("=== Test 3: Admin Reject Helper ===")
                # Test rejection
                try:
                    reject_response = requests.put(f"{BASE_URL}/admin/reject-helper/{helper_id}", headers=headers, timeout=10)
                    print(f"Status Code: {reject_response.status_code}")
                    
                    if reject_response.status_code == 200:
                        data = reject_response.json()
                        log_test("Reject Helper", True, data['message'])
                    else:
                        log_test("Reject Helper", False, f"Status: {reject_response.status_code}, Response: {reject_response.text}")
                except Exception as e:
                    log_test("Reject Helper", False, str(e))
                
                print("=== Test 4: Admin Delete Helper ===")
                # Test deletion
                try:
                    delete_response = requests.delete(f"{BASE_URL}/admin/delete-helper/{helper_id}", headers=headers, timeout=10)
                    print(f"Status Code: {delete_response.status_code}")
                    
                    if delete_response.status_code == 200:
                        data = delete_response.json()
                        log_test("Delete Helper", True, data['message'])
                    else:
                        log_test("Delete Helper", False, f"Status: {delete_response.status_code}, Response: {delete_response.text}")
                except Exception as e:
                    log_test("Delete Helper", False, str(e))
                    
        elif helper_response.status_code == 400 and "already registered" in helper_response.text:
            log_test("Create Helper for Rejection", True, "Helper already exists - proceeding with existing")
        else:
            log_test("Create Helper for Rejection", False, f"Status: {helper_response.status_code}")
            
    except Exception as e:
        log_test("Create Helper for Rejection", False, str(e))
    
    print("=== Test 5: Helper ID Format Verification ===")
    # Test that helper IDs are in the correct format
    try:
        helpers_response = requests.get(f"{BASE_URL}/helpers?show_all=true", headers=headers, timeout=10)
        if helpers_response.status_code == 200:
            helpers = helpers_response.json()
            valid_format = True
            helper_ids = []
            
            for helper in helpers:
                helper_id = helper.get('helper_id')
                if helper_id:
                    helper_ids.append(helper_id)
                    if not (helper_id.startswith('help') and len(helper_id) == 9 and helper_id[4:].isdigit()):
                        valid_format = False
                        break
            
            if valid_format and helper_ids:
                log_test("Helper ID Format", True, f"All helper IDs in correct format: {helper_ids}")
            elif not helper_ids:
                log_test("Helper ID Format", True, "No helpers with helper_id found")
            else:
                log_test("Helper ID Format", False, f"Invalid helper ID format found: {helper_ids}")
        else:
            log_test("Helper ID Format", False, f"Could not fetch helpers: {helpers_response.status_code}")
    except Exception as e:
        log_test("Helper ID Format", False, str(e))
    
    print("=" * 50)
    print("🎯 Additional Admin Features Test Complete!")

if __name__ == "__main__":
    test_additional_admin_features()