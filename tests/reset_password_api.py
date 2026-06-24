from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import requests
import os
import datetime
from dotenv import load_dotenv

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  
    allow_credentials=True,
    allow_methods=["*"],  
    allow_headers=["*"],  
)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

class ResetRequest(BaseModel):
    phone_number: str
    code: str
    email: str
    new_password: str

@app.api_route("/api/reset-password", methods=["POST", "PUT"])
def reset_password(req: ResetRequest):
    # 1. Verify code in password_reset_codes table
    code_resp = requests.get(
        f"{SUPABASE_URL}/rest/v1/password_reset_codes",
        headers={
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}"
        },
        params={
            "phone_number": f"eq.{req.phone_number}",
            "code": f"eq.{req.code}"
        }
    )
    code_data = code_resp.json()
    if not code_data:
        raise HTTPException(status_code=400, detail="Invalid or expired code.")
    from datetime import timezone
    expires_at = code_data[0]["expires_at"]
    expires_at_dt = datetime.datetime.fromisoformat(expires_at.replace("Z", "+00:00")).replace(tzinfo=timezone.utc)
    current_time = datetime.datetime.now(timezone.utc)
    if expires_at_dt < current_time:
        raise HTTPException(status_code=400, detail="Code has expired.")

    # 2. Find user by email
    user_resp = requests.get(
        f"{SUPABASE_URL}/rest/v1/users",
        headers={
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}"
        },
        params={"email": f"eq.{req.email}"}
    )
    user_data = user_resp.json()
    if not user_data:
        raise HTTPException(status_code=400, detail="User not found for this email.")
    user_id = user_data[0]["id"]

    # 3. Update password using Supabase Admin API
    admin_url = f"{SUPABASE_URL}/auth/v1/admin/users/{user_id}"
    admin_headers = {
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json"
    }
    admin_payload = {"password": req.new_password}
    
    print(f"Updating password for user {user_id}")
    print(f"URL: {admin_url}")
    print(f"Headers: { {k: '***' if 'key' in k.lower() or 'auth' in k.lower() else v for k, v in admin_headers.items()} }")
    
    # Using PUT instead of PATCH as required by Supabase Admin API
    admin_resp = requests.put(admin_url, headers=admin_headers, json=admin_payload)
    
    if admin_resp.status_code != 200:
        print(f"Failed to update password. Status code: {admin_resp.status_code}")
        print(f"Response: {admin_resp.text}")
        raise HTTPException(
            status_code=400, 
            detail=f"Failed to update password. Error: {admin_resp.text}"
        )

    # 4. Delete the reset code
    requests.delete(
        f"{SUPABASE_URL}/rest/v1/password_reset_codes",
        headers={
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}"
        },
        params={
            "phone_number": f"eq.{req.phone_number}",
            "code": f"eq.{req.code}"
        }
    )

    return {"success": True, "message": "Password updated successfully."}
