from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
from bson import ObjectId
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env', override=False)

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production-12345678')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# ============= MODELS =============

class HelperProfile(BaseModel):
    skills: List[str] = []
    hourly_rate: Optional[float] = None
    availability: List[str] = []  # e.g., ["Monday 9-5", "Tuesday 10-6"]
    location: Optional[str] = None
    experience_level: Optional[str] = None  # beginner, intermediate, expert
    bio: Optional[str] = None
    portfolio_images: List[str] = []  # base64 images
    is_online: bool = True  # online/offline status
    
    # Work category (primary profession)
    category: Optional[str] = None  # e.g., "Plumber", "Software Developer"
    
    # Approval status
    account_status: str = "pending"  # pending, approved, rejected
    
    # Personal details
    age: Optional[int] = None
    height: Optional[str] = None  # e.g., "5'8\"" or "172 cm"
    gender: Optional[str] = None  # e.g., "Male", "Female", "Other", "Prefer not to say"
    
    # Privacy settings for personal details
    show_age: bool = False
    show_height: bool = False
    show_gender: bool = False

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str
    phone: Optional[str] = None

class UserLogin(BaseModel):
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    password: str

class UserProfile(BaseModel):
    name: str
    phone: Optional[str] = None
    profile_image: Optional[str] = None

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    phone: Optional[str] = None
    profile_image: Optional[str] = None
    is_helper: bool = False
    is_admin: bool = False
    helper_id: Optional[str] = None  # e.g., help00001
    helper_profile: Optional[HelperProfile] = None
    average_rating: Optional[float] = None
    total_reviews: int = 0

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class BookingCreate(BaseModel):
    helper_id: str
    booking_date: str  # ISO format
    start_time: str
    end_time: str
    hours: float
    total_cost: float

class BookingResponse(BaseModel):
    id: str
    client_id: str
    helper_id: str
    client_name: str
    helper_name: str
    booking_date: str
    start_time: str
    end_time: str
    hours: float
    total_cost: float
    status: str
    created_at: str

class ReviewCreate(BaseModel):
    helper_id: str
    booking_id: str
    rating: int  # 1-5
    comment: Optional[str] = None

class ReviewResponse(BaseModel):
    id: str
    helper_id: str
    client_id: str
    client_name: str
    booking_id: str
    rating: int
    comment: Optional[str] = None
    created_at: str

class MessageCreate(BaseModel):
    receiver_id: str
    message: str
    booking_id: Optional[str] = None

class MessageResponse(BaseModel):
    id: str
    sender_id: str
    receiver_id: str
    sender_name: str
    message: str
    booking_id: Optional[str] = None
    timestamp: str
    read: bool

class ConversationResponse(BaseModel):
    user_id: str
    user_name: str
    user_image: Optional[str] = None
    last_message: str
    last_message_time: str
    unread_count: int

# ============= HELPER FUNCTIONS =============

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user

async def get_user_with_rating(user_doc):
    """Add average rating and total reviews to user document"""
    user_id = str(user_doc["_id"])
    reviews = await db.reviews.find({"helper_id": user_id}).to_list(1000)
    
    average_rating = None
    if reviews:
        average_rating = sum(r["rating"] for r in reviews) / len(reviews)
    
    return {
        "id": user_id,
        "email": user_doc["email"],
        "name": user_doc["name"],
        "phone": user_doc.get("phone"),
        "profile_image": user_doc.get("profile_image"),
        "is_helper": user_doc.get("is_helper", False),
        "is_admin": user_doc.get("is_admin", False),
        "helper_id": user_doc.get("helper_id"),
        "helper_profile": user_doc.get("helper_profile"),
        "average_rating": average_rating,
        "total_reviews": len(reviews)
    }

# ============= AUTH ROUTES =============

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserRegister):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # List of admin emails from environment
    admin_emails_str = os.environ.get('ADMIN_EMAILS', 'abhi25102002@gmail.com,abhishektheaor@gmail.com')
    admin_emails = [email.strip() for email in admin_emails_str.split(',')]
    is_admin = user_data.email.lower() in [email.lower() for email in admin_emails]
    
    # Create user
    user_dict = {
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "name": user_data.name,
        "phone": user_data.phone,
        "profile_image": None,
        "is_helper": False,
        "is_admin": is_admin,
        "helper_profile": None,
        "created_at": datetime.utcnow().isoformat()
    }
    
    result = await db.users.insert_one(user_dict)
    user_dict["_id"] = result.inserted_id
    
    # Create token
    access_token = create_access_token({"sub": str(result.inserted_id)})
    
    user_response = await get_user_with_rating(user_dict)
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user_response
    }

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    # Find user by email or phone
    query = {}
    if credentials.email:
        query["email"] = credentials.email
    elif credentials.phone:
        query["phone"] = credentials.phone
    else:
        raise HTTPException(status_code=400, detail="Email or phone is required")
    
    user = await db.users.find_one(query)
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    access_token = create_access_token({"sub": str(user["_id"])})
    
    user_response = await get_user_with_rating(user)
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user_response
    }

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user = Depends(get_current_user)):
    return await get_user_with_rating(current_user)

# ============= USER/PROFILE ROUTES =============

@api_router.put("/users/profile", response_model=UserResponse)
async def update_profile(profile_data: UserProfile, current_user = Depends(get_current_user)):
    update_dict = {
        "name": profile_data.name,
        "phone": profile_data.phone,
    }
    if profile_data.profile_image:
        update_dict["profile_image"] = profile_data.profile_image
    
    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": update_dict}
    )
    
    updated_user = await db.users.find_one({"_id": current_user["_id"]})
    return await get_user_with_rating(updated_user)

@api_router.put("/users/helper-profile", response_model=UserResponse)
async def update_helper_profile(helper_data: HelperProfile, current_user = Depends(get_current_user)):
    # Generate helper_id if user is becoming a helper for the first time
    helper_id = None
    if not current_user.get("is_helper"):
        # Get the count of existing helpers to generate next ID
        helper_count = await db.users.count_documents({"is_helper": True})
        helper_id = f"help{str(helper_count + 1).zfill(5)}"  # e.g., help00001, help00002
    else:
        # Keep existing helper_id
        helper_id = current_user.get("helper_id")
    
    update_data = {
        "is_helper": True,
        "helper_profile": helper_data.dict(),
        "helper_id": helper_id
    }
    
    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": update_data}
    )
    
    updated_user = await db.users.find_one({"_id": current_user["_id"]})
    return await get_user_with_rating(updated_user)

@api_router.put("/users/toggle-online")
async def toggle_online_status(current_user = Depends(get_current_user)):
    """Toggle helper's online/offline status"""
    if not current_user.get("is_helper"):
        raise HTTPException(status_code=400, detail="User is not a helper")
    
    helper_profile = current_user.get("helper_profile", {})
    current_status = helper_profile.get("is_online", True)
    new_status = not current_status
    
    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": {"helper_profile.is_online": new_status}}
    )
    
    return {"is_online": new_status, "message": f"You are now {'online' if new_status else 'offline'}"}

@api_router.get("/users/{user_id}", response_model=UserResponse)
async def get_user(user_id: str):
    try:
        user = await db.users.find_one({"_id": ObjectId(user_id)})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return await get_user_with_rating(user)
    except Exception as e:
        raise HTTPException(status_code=400, detail="Invalid user ID")

# ============= HELPER ROUTES =============

@api_router.get("/helpers", response_model=List[UserResponse])
async def get_helpers(
    skills: Optional[str] = None,
    location: Optional[str] = None,
    min_rate: Optional[float] = None,
    max_rate: Optional[float] = None,
    online_only: Optional[bool] = False,
    category: Optional[str] = None,
    show_all: Optional[bool] = False  # For admin to see all helpers
):
    query = {"is_helper": True}
    
    helpers = await db.users.find(query).to_list(1000)
    
    # Filter in Python for more complex queries
    filtered_helpers = []
    for helper in helpers:
        helper_profile = helper.get("helper_profile")
        if not helper_profile:
            continue
        
        # Filter by approval status (only show approved unless show_all is True)
        if not show_all and helper_profile.get("account_status", "pending") != "approved":
            continue
        
        # Filter by online status
        if online_only and not helper_profile.get("is_online", True):
            continue
        
        # Filter by category
        if category:
            helper_category = helper_profile.get("category", "").lower()
            if category.lower() not in helper_category:
                continue
        
        # Filter by skills
        if skills:
            skill_list = [s.strip().lower() for s in skills.split(",")]
            helper_skills = [s.lower() for s in helper_profile.get("skills", [])]
            if not any(skill in helper_skills for skill in skill_list):
                continue
        
        # Filter by location
        if location:
            helper_location = helper_profile.get("location", "").lower()
            if location.lower() not in helper_location:
                continue
        
        # Filter by rate
        hourly_rate = helper_profile.get("hourly_rate")
        if hourly_rate:
            if min_rate and hourly_rate < min_rate:
                continue
            if max_rate and hourly_rate > max_rate:
                continue
        
        filtered_helpers.append(helper)
    
    # Get helpers with ratings
    result = []
    for helper in filtered_helpers:
        result.append(await get_user_with_rating(helper))
    
    return result

@api_router.get("/helpers/{helper_id}", response_model=UserResponse)
async def get_helper(helper_id: str):
    try:
        helper = await db.users.find_one({"_id": ObjectId(helper_id), "is_helper": True})
        if not helper:
            raise HTTPException(status_code=404, detail="Helper not found")
        return await get_user_with_rating(helper)
    except Exception as e:
        raise HTTPException(status_code=400, detail="Invalid helper ID")

# ============= BOOKING ROUTES =============

@api_router.post("/bookings", response_model=BookingResponse)
async def create_booking(booking_data: BookingCreate, current_user = Depends(get_current_user)):
    # Get helper info
    try:
        helper = await db.users.find_one({"_id": ObjectId(booking_data.helper_id)})
        if not helper:
            raise HTTPException(status_code=404, detail="Helper not found")
    except:
        raise HTTPException(status_code=400, detail="Invalid helper ID")
    
    booking_dict = {
        "client_id": str(current_user["_id"]),
        "helper_id": booking_data.helper_id,
        "client_name": current_user["name"],
        "helper_name": helper["name"],
        "booking_date": booking_data.booking_date,
        "start_time": booking_data.start_time,
        "end_time": booking_data.end_time,
        "hours": booking_data.hours,
        "total_cost": booking_data.total_cost,
        "status": "confirmed",
        "created_at": datetime.utcnow().isoformat()
    }
    
    result = await db.bookings.insert_one(booking_dict)
    booking_dict["id"] = str(result.inserted_id)
    
    return booking_dict

@api_router.get("/bookings/my-bookings", response_model=List[BookingResponse])
async def get_my_bookings(current_user = Depends(get_current_user)):
    user_id = str(current_user["_id"])
    
    # Get bookings where user is client or helper
    bookings = await db.bookings.find({
        "$or": [
            {"client_id": user_id},
            {"helper_id": user_id}
        ]
    }).sort("created_at", -1).to_list(1000)
    
    result = []
    for booking in bookings:
        result.append({
            "id": str(booking["_id"]),
            "client_id": booking["client_id"],
            "helper_id": booking["helper_id"],
            "client_name": booking["client_name"],
            "helper_name": booking["helper_name"],
            "booking_date": booking["booking_date"],
            "start_time": booking["start_time"],
            "end_time": booking["end_time"],
            "hours": booking["hours"],
            "total_cost": booking["total_cost"],
            "status": booking["status"],
            "created_at": booking["created_at"]
        })
    
    return result

@api_router.get("/bookings/{booking_id}", response_model=BookingResponse)
async def get_booking(booking_id: str, current_user = Depends(get_current_user)):
    try:
        booking = await db.bookings.find_one({"_id": ObjectId(booking_id)})
        if not booking:
            raise HTTPException(status_code=404, detail="Booking not found")
        
        user_id = str(current_user["_id"])
        if booking["client_id"] != user_id and booking["helper_id"] != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        return {
            "id": str(booking["_id"]),
            "client_id": booking["client_id"],
            "helper_id": booking["helper_id"],
            "client_name": booking["client_name"],
            "helper_name": booking["helper_name"],
            "booking_date": booking["booking_date"],
            "start_time": booking["start_time"],
            "end_time": booking["end_time"],
            "hours": booking["hours"],
            "total_cost": booking["total_cost"],
            "status": booking["status"],
            "created_at": booking["created_at"]
        }
    except HTTPException:
        raise
    except:
        raise HTTPException(status_code=400, detail="Invalid booking ID")

@api_router.put("/bookings/{booking_id}/cancel")
async def cancel_booking(booking_id: str, current_user = Depends(get_current_user)):
    try:
        booking = await db.bookings.find_one({"_id": ObjectId(booking_id)})
        if not booking:
            raise HTTPException(status_code=404, detail="Booking not found")
        
        user_id = str(current_user["_id"])
        if booking["client_id"] != user_id and booking["helper_id"] != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        await db.bookings.update_one(
            {"_id": ObjectId(booking_id)},
            {"$set": {"status": "cancelled"}}
        )
        
        return {"message": "Booking cancelled successfully"}
    except HTTPException:
        raise
    except:
        raise HTTPException(status_code=400, detail="Invalid booking ID")

@api_router.put("/bookings/{booking_id}/complete")
async def complete_booking(booking_id: str, current_user = Depends(get_current_user)):
    try:
        booking = await db.bookings.find_one({"_id": ObjectId(booking_id)})
        if not booking:
            raise HTTPException(status_code=404, detail="Booking not found")
        
        user_id = str(current_user["_id"])
        if booking["helper_id"] != user_id:
            raise HTTPException(status_code=403, detail="Only helper can mark as completed")
        
        await db.bookings.update_one(
            {"_id": ObjectId(booking_id)},
            {"$set": {"status": "completed"}}
        )
        
        return {"message": "Booking completed successfully"}
    except HTTPException:
        raise
    except:
        raise HTTPException(status_code=400, detail="Invalid booking ID")

# ============= REVIEW ROUTES =============

@api_router.post("/reviews", response_model=ReviewResponse)
async def create_review(review_data: ReviewCreate, current_user = Depends(get_current_user)):
    # Check if booking exists and is completed
    try:
        booking = await db.bookings.find_one({"_id": ObjectId(review_data.booking_id)})
        if not booking:
            raise HTTPException(status_code=404, detail="Booking not found")
        
        if booking["status"] != "completed":
            raise HTTPException(status_code=400, detail="Can only review completed bookings")
        
        user_id = str(current_user["_id"])
        if booking["client_id"] != user_id:
            raise HTTPException(status_code=403, detail="Only client can review")
        
        # Check if review already exists
        existing_review = await db.reviews.find_one({"booking_id": review_data.booking_id})
        if existing_review:
            raise HTTPException(status_code=400, detail="Review already exists for this booking")
        
        review_dict = {
            "helper_id": review_data.helper_id,
            "client_id": user_id,
            "client_name": current_user["name"],
            "booking_id": review_data.booking_id,
            "rating": review_data.rating,
            "comment": review_data.comment,
            "created_at": datetime.utcnow().isoformat()
        }
        
        result = await db.reviews.insert_one(review_dict)
        review_dict["id"] = str(result.inserted_id)
        
        return review_dict
    except HTTPException:
        raise
    except:
        raise HTTPException(status_code=400, detail="Invalid data")

@api_router.get("/reviews/helper/{helper_id}", response_model=List[ReviewResponse])
async def get_helper_reviews(helper_id: str):
    reviews = await db.reviews.find({"helper_id": helper_id}).sort("created_at", -1).to_list(1000)
    
    result = []
    for review in reviews:
        result.append({
            "id": str(review["_id"]),
            "helper_id": review["helper_id"],
            "client_id": review["client_id"],
            "client_name": review["client_name"],
            "booking_id": review["booking_id"],
            "rating": review["rating"],
            "comment": review.get("comment"),
            "created_at": review["created_at"]
        })
    
    return result

# ============= MESSAGE ROUTES =============

@api_router.post("/messages", response_model=MessageResponse)
async def send_message(message_data: MessageCreate, current_user = Depends(get_current_user)):
    message_dict = {
        "sender_id": str(current_user["_id"]),
        "receiver_id": message_data.receiver_id,
        "sender_name": current_user["name"],
        "message": message_data.message,
        "booking_id": message_data.booking_id,
        "timestamp": datetime.utcnow().isoformat(),
        "read": False
    }
    
    result = await db.messages.insert_one(message_dict)
    message_dict["id"] = str(result.inserted_id)
    
    return message_dict

@api_router.get("/messages/conversation/{user_id}", response_model=List[MessageResponse])
async def get_conversation(user_id: str, current_user = Depends(get_current_user)):
    current_user_id = str(current_user["_id"])
    
    messages = await db.messages.find({
        "$or": [
            {"sender_id": current_user_id, "receiver_id": user_id},
            {"sender_id": user_id, "receiver_id": current_user_id}
        ]
    }).sort("timestamp", 1).to_list(1000)
    
    # Mark messages as read
    await db.messages.update_many(
        {"sender_id": user_id, "receiver_id": current_user_id, "read": False},
        {"$set": {"read": True}}
    )
    
    result = []
    for msg in messages:
        result.append({
            "id": str(msg["_id"]),
            "sender_id": msg["sender_id"],
            "receiver_id": msg["receiver_id"],
            "sender_name": msg["sender_name"],
            "message": msg["message"],
            "booking_id": msg.get("booking_id"),
            "timestamp": msg["timestamp"],
            "read": msg["read"]
        })
    
    return result

@api_router.get("/messages/conversations", response_model=List[ConversationResponse])
async def get_conversations(current_user = Depends(get_current_user)):
    current_user_id = str(current_user["_id"])
    
    # Get all messages involving current user
    messages = await db.messages.find({
        "$or": [
            {"sender_id": current_user_id},
            {"receiver_id": current_user_id}
        ]
    }).sort("timestamp", -1).to_list(1000)
    
    # Group by conversation partner
    conversations = {}
    for msg in messages:
        partner_id = msg["receiver_id"] if msg["sender_id"] == current_user_id else msg["sender_id"]
        
        if partner_id not in conversations:
            conversations[partner_id] = {
                "last_message": msg["message"],
                "last_message_time": msg["timestamp"],
                "unread_count": 0
            }
        
        # Count unread messages
        if msg["receiver_id"] == current_user_id and not msg["read"]:
            conversations[partner_id]["unread_count"] += 1
    
    # Get user details for each conversation
    result = []
    for partner_id, conv_data in conversations.items():
        try:
            partner = await db.users.find_one({"_id": ObjectId(partner_id)})
            if partner:
                result.append({
                    "user_id": partner_id,
                    "user_name": partner["name"],
                    "user_image": partner.get("profile_image"),
                    "last_message": conv_data["last_message"],
                    "last_message_time": conv_data["last_message_time"],
                    "unread_count": conv_data["unread_count"]
                })
        except:
            continue
    
    return result

@api_router.put("/messages/{message_id}/read")
async def mark_message_read(message_id: str, current_user = Depends(get_current_user)):
    try:
        await db.messages.update_one(
            {"_id": ObjectId(message_id)},
            {"$set": {"read": True}}
        )
        return {"message": "Message marked as read"}
    except:
        raise HTTPException(status_code=400, detail="Invalid message ID")

# ============= ADMIN ROUTES =============

@api_router.get("/admin/pending-helpers", response_model=List[UserResponse])
async def get_pending_helpers(current_user = Depends(get_current_user)):
    """Get all helpers pending approval (admin only)"""
    if not current_user.get("is_admin", False):
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Find all helpers with pending status
    helpers = await db.users.find({"is_helper": True}).to_list(1000)
    
    pending_helpers = []
    for helper in helpers:
        helper_profile = helper.get("helper_profile")
        if helper_profile and helper_profile.get("account_status", "pending") == "pending":
            pending_helpers.append(await get_user_with_rating(helper))
    
    return pending_helpers

@api_router.put("/admin/approve-helper/{helper_id}")
async def approve_helper(helper_id: str, current_user = Depends(get_current_user)):
    """Approve a helper account (admin only)"""
    if not current_user.get("is_admin", False):
        raise HTTPException(status_code=403, detail="Admin access required")
    
    try:
        result = await db.users.update_one(
            {"_id": ObjectId(helper_id), "is_helper": True},
            {"$set": {"helper_profile.account_status": "approved"}}
        )
        
        if result.modified_count == 0:
            raise HTTPException(status_code=404, detail="Helper not found")
        
        return {"message": "Helper approved successfully"}
    except HTTPException:
        raise
    except:
        raise HTTPException(status_code=400, detail="Invalid helper ID")

@api_router.put("/admin/reject-helper/{helper_id}")
async def reject_helper(helper_id: str, current_user = Depends(get_current_user)):
    """Reject a helper account (admin only)"""
    if not current_user.get("is_admin", False):
        raise HTTPException(status_code=403, detail="Admin access required")
    
    try:
        result = await db.users.update_one(
            {"_id": ObjectId(helper_id), "is_helper": True},
            {"$set": {"helper_profile.account_status": "rejected"}}
        )
        
        if result.modified_count == 0:
            raise HTTPException(status_code=404, detail="Helper not found")
        
        return {"message": "Helper rejected"}
    except HTTPException:
        raise
    except:
        raise HTTPException(status_code=400, detail="Invalid helper ID")

@api_router.delete("/admin/delete-helper/{helper_id}")
async def delete_helper(helper_id: str, current_user = Depends(get_current_user)):
    """Delete a helper account permanently (admin only)"""
    if not current_user.get("is_admin", False):
        raise HTTPException(status_code=403, detail="Admin access required")
    
    try:
        # Delete the user account
        result = await db.users.delete_one({"_id": ObjectId(helper_id), "is_helper": True})
        
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Helper not found")
        
        # Also delete related data
        await db.bookings.delete_many({"$or": [
            {"helper_id": helper_id},
            {"client_id": helper_id}
        ]})
        await db.reviews.delete_many({"helper_id": helper_id})
        await db.messages.delete_many({"$or": [
            {"sender_id": helper_id},
            {"receiver_id": helper_id}
        ]})
        
        return {"message": "Helper account deleted successfully"}
    except HTTPException:
        raise
    except:
        raise HTTPException(status_code=400, detail="Invalid helper ID")

# ============= ADMIN SETUP ROUTE =============

@api_router.post("/admin/setup-admins")
async def setup_admins():
    """One-time setup to make specific emails admins"""
    admin_emails = ["abhi25102002@gmail.com", "abhishektheaor@gmail.com"]
    
    updated_count = 0
    for email in admin_emails:
        result = await db.users.update_one(
            {"email": {"$regex": f"^{email}$", "$options": "i"}},  # Case insensitive
            {"$set": {"is_admin": True}}
        )
        if result.modified_count > 0:
            updated_count += 1
    
    return {
        "message": f"Admin setup complete. Updated {updated_count} users.",
        "admin_emails": admin_emails
    }

# ============= PASSWORD RESET ROUTES =============

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    email: EmailStr
    reset_code: str
    new_password: str

@api_router.post("/auth/forgot-password")
async def forgot_password(request: ForgotPasswordRequest):
    """Generate a password reset code for the user"""
    user = await db.users.find_one({"email": request.email})
    if not user:
        # Don't reveal if email exists or not for security
        return {"message": "If the email exists, a reset code has been generated"}
    
    # Generate a 6-digit reset code
    import random
    reset_code = ''.join([str(random.randint(0, 9)) for _ in range(6)])
    
    # Store reset code with expiry (15 minutes)
    expiry = datetime.utcnow() + timedelta(minutes=15)
    await db.users.update_one(
        {"_id": user["_id"]},
        {"$set": {
            "reset_code": reset_code,
            "reset_code_expiry": expiry.isoformat()
        }}
    )
    
    # In a real app, send this via email
    # For now, return it in response (remove in production)
    return {
        "message": "Reset code generated",
        "reset_code": reset_code,  # ONLY FOR TESTING - Remove in production
        "note": "In production, this code would be sent via email"
    }

@api_router.post("/auth/reset-password")
async def reset_password(request: ResetPasswordRequest):
    """Reset password using the reset code"""
    user = await db.users.find_one({"email": request.email})
    if not user:
        raise HTTPException(status_code=400, detail="Invalid email or reset code")
    
    # Check if reset code exists and matches
    if not user.get("reset_code") or user.get("reset_code") != request.reset_code:
        raise HTTPException(status_code=400, detail="Invalid email or reset code")
    
    # Check if reset code has expired
    expiry = user.get("reset_code_expiry")
    if not expiry or datetime.fromisoformat(expiry) < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Reset code has expired")
    
    # Update password and remove reset code
    await db.users.update_one(
        {"_id": user["_id"]},
        {"$set": {
            "password": hash_password(request.new_password)
        },
        "$unset": {
            "reset_code": "",
            "reset_code_expiry": ""
        }}
    )
    
    return {"message": "Password reset successfully"}

# Include the router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
