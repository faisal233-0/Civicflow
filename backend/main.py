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

class IssueStatusUpdate(BaseModel):
    status: str

def generate_ref_id():
    return "CF-" + "".join(random.choices(string.digits, k=4))

@app.get("/")
def read_root():
    return {"status": "ok", "message": "CivicFlow API is running"}

@app.post("/issues")
def create_issue(issue: IssueCreate):
    try:
        data = {
            "reference_id": generate_ref_id(),
            "lat": issue.lat,
            "lng": issue.lng,
            "category": issue.category,
            "severity": issue.severity,
            "description": issue.description,
            "photo_url": issue.photo_url,
            "status": "Logged"
        }
        
        # Insert into Supabase
        response = supabase.table("issues").insert(data).execute()
        
        return {"status": "success", "reference_id": data["reference_id"], "issue": response.data[0]}
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))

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
        res = supabase.table("issues").update({"status": payload.status}).eq("id", issue_id).execute()
        if not res.data:
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail="Issue not found")
        return {"status": "success", "issue": res.data[0]}
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))
