#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Freelance Helper Marketplace
Tests all backend endpoints with realistic data and proper error handling.
"""

import requests
import json
import uuid
from datetime import datetime, timedelta
import time

# Backend configuration
BASE_URL = "https://helper-marketplace.preview.emergentagent.com/api"
TIMEOUT = 30

# Test data
TEST_USERS = {
    "helper": {
        "email": "sarah.helper@example.com",
        "password": "SecurePass123!",
        "name": "Sarah Johnson",
        "phone": "555-123-4567"
    },
    "client": {
        "email": "mike.client@example.com", 
        "password": "ClientPass456!",
        "name": "Mike Rodriguez",
        "phone": "555-987-6543"
    }
}

# Global variables to store tokens and IDs
tokens = {}
user_ids = {}
booking_id = None

class TestResult:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.errors = []
    
    def success(self, test_name):
        self.passed += 1
        print(f"✅ {test_name}")
    
    def failure(self, test_name, error):
        self.failed += 1
        self.errors.append(f"{test_name}: {error}")
        print(f"❌ {test_name}: {error}")
    
    def summary(self):
        total = self.passed + self.failed
        print(f"\n{'='*60}")
        print(f"TEST SUMMARY: {self.passed}/{total} tests passed")
        if self.errors:
            print(f"\nFAILED TESTS:")
            for error in self.errors:
                print(f"  - {error}")
        print(f"{'='*60}\n")
        return self.failed == 0

def make_request(method, endpoint, data=None, headers=None, token=None):
    """Helper function to make HTTP requests"""
    url = f"{BASE_URL}{endpoint}"
    
    if headers is None:
        headers = {"Content-Type": "application/json"}
    
    if token:
        headers["Authorization"] = f"Bearer {token}"
    
    try:
        if method == "GET":
            response = requests.get(url, headers=headers, timeout=TIMEOUT)
        elif method == "POST":
            response = requests.post(url, json=data, headers=headers, timeout=TIMEOUT)
        elif method == "PUT":
            response = requests.put(url, json=data, headers=headers, timeout=TIMEOUT)
        elif method == "DELETE":
            response = requests.delete(url, headers=headers, timeout=TIMEOUT)
        else:
            raise ValueError(f"Unsupported HTTP method: {method}")
        
        return response
    except requests.exceptions.RequestException as e:
        print(f"Request failed: {e}")
        return None

def test_authentication_flow(result):
    """Test user registration, login, and profile retrieval"""
    print("\n🔐 Testing Authentication Flow...")
    
    # Test user registration for helper
    print("Testing helper registration...")
    response = make_request("POST", "/auth/register", TEST_USERS["helper"])
    
    if response and response.status_code == 200:
        data = response.json()
        if "access_token" in data and "user" in data:
            tokens["helper"] = data["access_token"]
            user_ids["helper"] = data["user"]["id"]
            result.success("Helper registration")
        else:
            result.failure("Helper registration", "Invalid response format")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        if response:
            try:
                error_detail = response.json().get("detail", "Unknown error")
                error_msg += f": {error_detail}"
            except:
                pass
        result.failure("Helper registration", error_msg)
    
    # Test user registration for client
    print("Testing client registration...")
    response = make_request("POST", "/auth/register", TEST_USERS["client"])
    
    if response and response.status_code == 200:
        data = response.json()
        if "access_token" in data and "user" in data:
            tokens["client"] = data["access_token"]
            user_ids["client"] = data["user"]["id"]
            result.success("Client registration")
        else:
            result.failure("Client registration", "Invalid response format")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        if response:
            try:
                error_detail = response.json().get("detail", "Unknown error")
                error_msg += f": {error_detail}"
            except:
                pass
        result.failure("Client registration", error_msg)
    
    # Test login
    print("Testing login...")
    response = make_request("POST", "/auth/login", {
        "email": TEST_USERS["helper"]["email"],
        "password": TEST_USERS["helper"]["password"]
    })
    
    if response and response.status_code == 200:
        data = response.json()
        if "access_token" in data:
            result.success("Login")
        else:
            result.failure("Login", "No access token in response")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        result.failure("Login", error_msg)
    
    # Test get current user
    print("Testing get current user...")
    if "helper" in tokens:
        response = make_request("GET", "/auth/me", token=tokens["helper"])
        
        if response and response.status_code == 200:
            data = response.json()
            if "id" in data and "email" in data:
                result.success("Get current user")
            else:
                result.failure("Get current user", "Invalid user data")
        else:
            error_msg = f"Status {response.status_code}" if response else "No response"
            result.failure("Get current user", error_msg)
    else:
        result.failure("Get current user", "No helper token available")

def test_helper_profile_setup(result):
    """Test helper profile creation and updates"""
    print("\n🛠️  Testing Helper Profile Setup...")
    
    if "helper" not in tokens:
        result.failure("Helper profile setup", "No helper token available")
        return
    
    profile_data = {
        "skills": ["Cleaning", "Gardening", "Moving"],
        "hourly_rate": 25.0,
        "location": "New York",
        "experience_level": "intermediate",
        "bio": "Experienced helper available for various tasks",
        "availability": ["Monday 9-5", "Tuesday 9-5"]
    }
    
    response = make_request("PUT", "/users/helper-profile", profile_data, token=tokens["helper"])
    
    if response and response.status_code == 200:
        data = response.json()
        if data.get("is_helper") and "helper_profile" in data:
            helper_profile = data["helper_profile"]
            if (helper_profile.get("skills") == profile_data["skills"] and
                helper_profile.get("hourly_rate") == profile_data["hourly_rate"]):
                result.success("Helper profile setup")
            else:
                result.failure("Helper profile setup", "Profile data mismatch")
        else:
            result.failure("Helper profile setup", "Invalid response structure")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        result.failure("Helper profile setup", error_msg)

def test_helper_listing(result):
    """Test helper listing and filtering"""
    print("\n📋 Testing Helper Listing...")
    
    # Test get all helpers
    print("Testing get all helpers...")
    response = make_request("GET", "/helpers")
    
    if response and response.status_code == 200:
        data = response.json()
        if isinstance(data, list):
            result.success("Get all helpers")
            
            # Test filtering by skills and location
            print("Testing helper filtering...")
            response = make_request("GET", "/helpers?skills=Cleaning&location=New York")
            
            if response and response.status_code == 200:
                filtered_data = response.json()
                if isinstance(filtered_data, list):
                    result.success("Helper filtering")
                else:
                    result.failure("Helper filtering", "Invalid response format")
            else:
                error_msg = f"Status {response.status_code}" if response else "No response"
                result.failure("Helper filtering", error_msg)
        else:
            result.failure("Get all helpers", "Response is not a list")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        result.failure("Get all helpers", error_msg)

def test_booking_system(result):
    """Test booking creation, retrieval, and management"""
    print("\n📅 Testing Booking System...")
    
    global booking_id
    
    if "client" not in tokens or "helper" not in user_ids:
        result.failure("Booking system", "Missing required tokens/IDs")
        return
    
    # Test create booking
    print("Testing booking creation...")
    tomorrow = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
    
    booking_data = {
        "helper_id": user_ids["helper"],
        "booking_date": tomorrow,
        "start_time": "09:00",
        "end_time": "17:00", 
        "hours": 8,
        "total_cost": 200.0
    }
    
    response = make_request("POST", "/bookings", booking_data, token=tokens["client"])
    
    if response and response.status_code == 200:
        data = response.json()
        if "id" in data:
            booking_id = data["id"]
            result.success("Booking creation")
        else:
            result.failure("Booking creation", "No booking ID in response")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        if response:
            try:
                error_detail = response.json().get("detail", "Unknown error")
                error_msg += f": {error_detail}"
            except:
                pass
        result.failure("Booking creation", error_msg)
    
    # Test get user bookings
    print("Testing get my bookings...")
    response = make_request("GET", "/bookings/my-bookings", token=tokens["client"])
    
    if response and response.status_code == 200:
        data = response.json()
        if isinstance(data, list):
            result.success("Get my bookings")
        else:
            result.failure("Get my bookings", "Response is not a list")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        result.failure("Get my bookings", error_msg)
    
    # Test complete booking (as helper)
    if booking_id:
        print("Testing booking completion...")
        response = make_request("PUT", f"/bookings/{booking_id}/complete", token=tokens["helper"])
        
        if response and response.status_code == 200:
            result.success("Booking completion")
        else:
            error_msg = f"Status {response.status_code}" if response else "No response"
            result.failure("Booking completion", error_msg)

def test_reviews_system(result):
    """Test review creation and retrieval"""
    print("\n⭐ Testing Reviews System...")
    
    if not booking_id or "client" not in tokens or "helper" not in user_ids:
        result.failure("Reviews system", "Missing required booking/tokens")
        return
    
    # Test create review
    print("Testing review creation...")
    review_data = {
        "helper_id": user_ids["helper"],
        "booking_id": booking_id,
        "rating": 5,
        "comment": "Excellent service! Very professional and thorough."
    }
    
    response = make_request("POST", "/reviews", review_data, token=tokens["client"])
    
    if response and response.status_code == 200:
        data = response.json()
        if "id" in data and data.get("rating") == 5:
            result.success("Review creation")
        else:
            result.failure("Review creation", "Invalid review data")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        if response:
            try:
                error_detail = response.json().get("detail", "Unknown error")
                error_msg += f": {error_detail}"
            except:
                pass
        result.failure("Review creation", error_msg)
    
    # Test get helper reviews
    print("Testing get helper reviews...")
    response = make_request("GET", f"/reviews/helper/{user_ids['helper']}")
    
    if response and response.status_code == 200:
        data = response.json()
        if isinstance(data, list):
            result.success("Get helper reviews")
        else:
            result.failure("Get helper reviews", "Response is not a list")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        result.failure("Get helper reviews", error_msg)

def test_messaging_system(result):
    """Test messaging functionality"""
    print("\n💬 Testing Messaging System...")
    
    if "client" not in tokens or "helper" not in user_ids:
        result.failure("Messaging system", "Missing required tokens/IDs")
        return
    
    # Test send message
    print("Testing send message...")
    message_data = {
        "receiver_id": user_ids["helper"],
        "message": "Hello! I'd like to discuss the completed work. Thank you!",
        "booking_id": booking_id
    }
    
    response = make_request("POST", "/messages", message_data, token=tokens["client"])
    
    if response and response.status_code == 200:
        data = response.json()
        if "id" in data and data.get("message") == message_data["message"]:
            result.success("Send message")
        else:
            result.failure("Send message", "Invalid message data")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        result.failure("Send message", error_msg)
    
    # Test get conversations
    print("Testing get conversations...")
    response = make_request("GET", "/messages/conversations", token=tokens["client"])
    
    if response and response.status_code == 200:
        data = response.json()
        if isinstance(data, list):
            result.success("Get conversations")
        else:
            result.failure("Get conversations", "Response is not a list")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        result.failure("Get conversations", error_msg)
    
    # Test get specific conversation
    print("Testing get conversation messages...")
    response = make_request("GET", f"/messages/conversation/{user_ids['helper']}", token=tokens["client"])
    
    if response and response.status_code == 200:
        data = response.json()
        if isinstance(data, list):
            result.success("Get conversation messages")
        else:
            result.failure("Get conversation messages", "Response is not a list")
    else:
        error_msg = f"Status {response.status_code}" if response else "No response"
        result.failure("Get conversation messages", error_msg)

def test_error_cases(result):
    """Test various error scenarios and edge cases"""
    print("\n🚨 Testing Error Cases...")
    
    # Test unauthorized access
    print("Testing unauthorized access...")
    response = make_request("GET", "/auth/me")
    
    if response and response.status_code in [401, 403]:  # Accept both 401 and 403 for unauthorized
        result.success("Unauthorized access handling")
    else:
        result.failure("Unauthorized access handling", f"Expected 401/403, got {response.status_code if response else 'No response'}")
    
    # Test invalid login
    print("Testing invalid login...")
    response = make_request("POST", "/auth/login", {
        "email": "invalid@example.com",
        "password": "wrongpassword"
    })
    
    if response and response.status_code == 401:
        result.success("Invalid login handling")
    else:
        result.failure("Invalid login handling", f"Expected 401, got {response.status_code if response else 'No response'}")
    
    # Test duplicate email registration
    print("Testing duplicate email registration...")
    response = make_request("POST", "/auth/register", TEST_USERS["helper"])
    
    if response and response.status_code == 400:
        result.success("Duplicate email handling")
    else:
        result.failure("Duplicate email handling", f"Expected 400, got {response.status_code if response else 'No response'}")

def main():
    """Main test execution function"""
    print("🚀 Starting Freelance Helper Marketplace Backend API Tests")
    print(f"Testing against: {BASE_URL}")
    print("=" * 60)
    
    result = TestResult()
    
    # Run all test suites
    test_authentication_flow(result)
    test_helper_profile_setup(result)
    test_helper_listing(result)
    test_booking_system(result)
    test_reviews_system(result)
    test_messaging_system(result)
    test_error_cases(result)
    
    # Print final summary
    success = result.summary()
    
    if success:
        print("🎉 All backend tests passed successfully!")
        return 0
    else:
        print("❌ Some backend tests failed. Check the logs above for details.")
        return 1

if __name__ == "__main__":
    exit(main())