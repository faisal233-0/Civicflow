from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="CivicFlow API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")
supabase: Client = create_client(url, key)

from pydantic import BaseModel
import uuid
import random
import string

class IssueCreate(BaseModel):
    lat: float
    lng: float
    category: str
    severity: str
    description: str | None = None
    photo_url: str | None = None
    user_id: str | None = None

class IssueStatusUpdate(BaseModel):
    status: str
    resolution_photo_url: str | None = None
    resolution_lat: float | None = None
    resolution_lng: float | None = None

def generate_ref_id():
    return "CF-" + "".join(random.choices(string.digits, k=4))

@app.get("/")
def read_root():
    return {"status": "ok", "message": "CivicFlow API is running"}

@app.post("/issues")
def create_issue(issue: IssueCreate):
    try:
        # Check for duplicates within 30 meters
        nearby = supabase.rpc("get_nearby_issues", {
            "p_lat": issue.lat, 
            "p_lng": issue.lng, 
            "p_radius_meters": 30.0
        }).execute()
        
        for existing in nearby.data:
            if existing["category"] == issue.category and existing["status"] != "Resolved":
                # Duplicate found! Increment upvote and link user
                current_votes = (existing.get("upvote_count") or 0) + 1
                supporters = existing.get("supporters") or []
                if issue.user_id and issue.user_id not in supporters:
                    supporters.append(issue.user_id)
                
                update_res = supabase.table("issues").update({
                    "upvote_count": current_votes,
                    "supporters": supporters
                }).eq("id", existing["id"]).execute()
                
                return {
                    "status": "merged", 
                    "message": "Similar report found within 30m. Upvoted instead of creating a duplicate.", 
                    "reference_id": existing["reference_id"],
                    "issue": update_res.data[0]
                }

        data = {
            "reference_id": generate_ref_id(),
            "lat": issue.lat,
            "lng": issue.lng,
            "category": issue.category,
            "severity": issue.severity,
            "description": issue.description,
            "photo_url": issue.photo_url,
            "status": "Logged",
            "upvote_count": 1,
            "supporters": [issue.user_id] if issue.user_id else []
        }
        
        # Insert into Supabase
        response = supabase.table("issues").insert(data).execute()
        
        # Reward points for verified report (+10)
        if issue.user_id:
            try:
                add_points(issue.user_id, 10)
            except:
                pass # Points failure shouldn't block report submission
            
        return {"status": "success", "reference_id": data["reference_id"], "issue": response.data[0]}
    except Exception as e:
        from fastapi import HTTPException
        # Return the actual error message for easier debugging
        error_msg = str(e)
        if hasattr(e, 'message'):
            error_msg = e.message
        print(f"Backend Error: {error_msg}")
        raise HTTPException(status_code=500, detail=error_msg)

from datetime import datetime, timezone

@app.get("/issues")
def get_issues():
    try:
        response = supabase.table("issues").select("*").order("created_at", desc=True).execute()
        issues = response.data
        now = datetime.now(timezone.utc)
        for issue in issues:
            if issue.get("created_at"):
                try:
                    created = datetime.fromisoformat(issue["created_at"].replace("Z", "+00:00"))
                    hours_diff = (now - created).total_seconds() / 3600
                    
                    is_breached = False
                    severity = issue.get("severity")
                    if severity == 'high' and hours_diff > 48:
                        is_breached = True
                    elif severity == 'medium' and hours_diff > 120:
                        is_breached = True
                    elif severity == 'low' and hours_diff > 168:
                        is_breached = True
                    
                    issue["is_breached"] = is_breached
                except ValueError:
                    issue["is_breached"] = False
            else:
                issue["is_breached"] = False
                
        return {"status": "success", "issues": issues}
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/issues/nearby")
def get_nearby_issues(lat: float, lng: float, radius: float = 500):
    try:
        response = supabase.rpc("get_nearby_issues", {"p_lat": lat, "p_lng": lng, "p_radius_meters": radius}).execute()
        return {"status": "success", "issues": response.data}
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/issues/{issue_id}/upvote")
def upvote_issue(issue_id: str):
    try:
        res = supabase.table("issues").select("upvote_count").eq("id", issue_id).execute()
        if not res.data:
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail="Issue not found")
        
        current_votes = res.data[0].get("upvote_count") or 0
        update_res = supabase.table("issues").update({"upvote_count": current_votes + 1}).eq("id", issue_id).execute()
        return {"status": "success", "issue": update_res.data[0]}
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))

@app.patch("/issues/{issue_id}/status")
def update_issue_status(issue_id: str, payload: IssueStatusUpdate):
    try:
        update_data = {"status": payload.status}
        
        if payload.status == "Resolved":
            if not payload.resolution_photo_url:
                from fastapi import HTTPException
                raise HTTPException(status_code=400, detail="Resolution photo is required to mark as Resolved")
            
            update_data["resolution_photo_url"] = payload.resolution_photo_url
            update_data["resolution_lat"] = payload.resolution_lat
            update_data["resolution_lng"] = payload.resolution_lng
            
        res = supabase.table("issues").update(update_data).eq("id", issue_id).execute()
        if not res.data:
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail="Issue not found")
        return {"status": "success", "issue": res.data[0]}
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))

class JuryVerification(BaseModel):
    user_id: str
    verification_status: str # 'Confirmed' or 'Broken'

@app.post("/issues/{issue_id}/verify")
def verify_issue(issue_id: str, payload: JuryVerification):
    try:
        # Record jury vote
        res = supabase.table("jury_verifications").upsert({
            "issue_id": issue_id,
            "user_id": payload.user_id,
            "verification_status": payload.verification_status
        }).execute()
        
        # Reward points for jury participation (+20)
        if payload.verification_status == 'Confirmed':
            add_points(payload.user_id, 20)
            
        return {"status": "success", "message": "Verification received"}
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/leaderboard")
def get_leaderboard():
    try:
        response = supabase.table("profiles").select("id, full_name, username, profile_points").order("profile_points", desc=True).limit(10).execute()
        return {"status": "success", "leaderboard": response.data}
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))

def add_points(user_id: str, points: int):
    try:
        # We use upsert-style logic to be more resilient
        res = supabase.table("profiles").select("profile_points").eq("id", user_id).execute()
        if res.data and len(res.data) > 0:
            current = res.data[0].get("profile_points") or 0
            supabase.table("profiles").update({"profile_points": current + points}).eq("id", user_id).execute()
        else:
            # Create profile if not exists - skip error if it's already there (race condition)
            try:
                supabase.table("profiles").insert({"id": user_id, "profile_points": points}).execute()
            except:
                pass
    except Exception as e:
        print(f"Error adding points for {user_id}: {e}")
