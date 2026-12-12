from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import os
import requests
from dotenv import load_dotenv

load_dotenv()

router = APIRouter()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

class EventRequest(BaseModel):
    user_id: str
    username: str
    title: str
    description: str
    date: str
    location: str
    image_url: str = None
    notes: str = None
    tasks: list = None

@router.post("/event/create")
def create_event(req: EventRequest):
    # 1. Insert event
    event_payload = {
        "title": req.title,
        "description": req.description,
        "date": req.date,
        "location": req.location,
        "created_by": req.user_id,
        "created_by_username": req.username,
        "image_url": req.image_url,
        "notes": req.notes,
        "tasks": req.tasks
    }
    event_resp = requests.post(
        f"{SUPABASE_URL}/rest/v1/events",
        headers={
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/json"
        },
        json=event_payload
    )
    if event_resp.status_code != 201:
        raise HTTPException(status_code=500, detail="Failed to create event.")
    event_data = event_resp.json()[0]
    # 2. Create notification for event creator
    notif_resp = requests.post(
        f"{SUPABASE_URL}/rest/v1/notifications",
        headers={
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/json"
        },
        json={
            "user_id": req.user_id,
            "type": "event",
            "is_read": False,
            "event_id": event_data["id"]
        }
    )
    return {"event": event_data, "notification_status": notif_resp.status_code}
