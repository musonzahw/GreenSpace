from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
import os
import requests
from dotenv import load_dotenv

load_dotenv()

router = APIRouter()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

class ForumPostRequest(BaseModel):
    user_id: str
    username: str
    message: str

class ForumCommentRequest(BaseModel):
    user_id: str
    username: str
    message_id: str
    comment: str

@router.post("/forum/post")
def create_forum_post(req: ForumPostRequest):
    # 1. Insert forum post
    post_resp = requests.post(
        f"{SUPABASE_URL}/rest/v1/forum_messages",
        headers={
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/json"
        },
        json={
            "user_id": req.user_id,
            "username": req.username,
            "message": req.message
        }
    )
    if post_resp.status_code != 201:
        raise HTTPException(status_code=500, detail="Failed to create forum post.")
    post_data = post_resp.json()[0]
    # 2. Create notifications for all users except the author
    users_resp = requests.get(
        f"{SUPABASE_URL}/rest/v1/users",
        headers={
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        }
    )
    users = users_resp.json()
    for user in users:
        if user["id"] != req.user_id:
            requests.post(
                f"{SUPABASE_URL}/rest/v1/notifications",
                headers={
                    "apikey": SUPABASE_SERVICE_ROLE_KEY,
                    "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
                    "Content-Type": "application/json"
                },
                json={
                    "user_id": user["id"],
                    "type": "post",
                    "is_read": False,
                    "post_id": post_data["id"]
                }
            )
    return {"post": post_data, "notification_status": "sent to all except author"}

@router.post("/forum/comment")
def create_forum_comment(req: ForumCommentRequest):
    # 1. Insert forum comment
    comment_resp = requests.post(
        f"{SUPABASE_URL}/rest/v1/forum_comments",
        headers={
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/json"
        },
        json={
            "user_id": req.user_id,
            "username": req.username,
            "message_id": req.message_id,
            "comment": req.comment
        }
    )
    if comment_resp.status_code != 201:
        raise HTTPException(status_code=500, detail="Failed to create forum comment.")
    comment_data = comment_resp.json()[0]
    # 2. Create notifications for all users except the author
    users_resp = requests.get(
        f"{SUPABASE_URL}/rest/v1/users",
        headers={
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        }
    )
    users = users_resp.json()
    for user in users:
        if user["id"] != req.user_id:
            requests.post(
                f"{SUPABASE_URL}/rest/v1/notifications",
                headers={
                    "apikey": SUPABASE_SERVICE_ROLE_KEY,
                    "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
                    "Content-Type": "application/json"
                },
                json={
                    "user_id": user["id"],
                    "type": "comment",
                    "is_read": False,
                    "comment_id": comment_data["id"]
                }
            )
    return {"comment": comment_data, "notification_status": "sent to all except author"}
