from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, Request, HTTPException, UploadFile, File, Form
from fastapi.responses import Response as FastAPIResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import json
import io
import secrets
import bcrypt
import jwt as pyjwt
import requests as http_requests
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field
from typing import List, Optional
from emergentintegrations.llm.chat import LlmChat, UserMessage

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

JWT_ALGORITHM = "HS256"
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
APP_NAME = "placement-os"

MODEL_MAP = {
    "gpt-5.2": ("openai", "gpt-5.2"),
    "claude-sonnet-4.5": ("anthropic", "claude-sonnet-4-5-20250929"),
    "gemini-3-flash": ("gemini", "gemini-3-flash-preview"),
}

# ---- Object Storage ----
storage_key = None

def init_storage():
    global storage_key
    if storage_key:
        return storage_key
    resp = http_requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_LLM_KEY}, timeout=30)
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key

def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = http_requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120
    )
    resp.raise_for_status()
    return resp.json()

# ---- Text Extraction ----
def extract_text_from_pdf(file_bytes):
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(file_bytes))
    return "\n".join((p.extract_text() or "") for p in reader.pages).strip()

def extract_text_from_docx(file_bytes):
    import docx
    doc = docx.Document(io.BytesIO(file_bytes))
    return "\n".join(p.text for p in doc.paragraphs).strip()

# ---- Auth Helpers ----
def get_jwt_secret():
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(minutes=60), "type": "access"}
    return pyjwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return pyjwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def set_auth_cookies(response, access_token, refresh_token):
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if token:
        try:
            payload = pyjwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
            if payload.get("type") == "access":
                user = await db.users.find_one({"user_id": payload["sub"]}, {"_id": 0})
                if user:
                    user.pop("password_hash", None)
                    return user
        except (pyjwt.ExpiredSignatureError, pyjwt.InvalidTokenError):
            pass

    session_token = request.cookies.get("session_token")
    if not session_token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer ") and not token:
            session_token = auth_header[7:]
    if session_token:
        session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
        if session:
            expires_at = session["expires_at"]
            if isinstance(expires_at, str):
                expires_at = datetime.fromisoformat(expires_at)
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at > datetime.now(timezone.utc):
                user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
                if user:
                    user.pop("password_hash", None)
                    return user
    raise HTTPException(status_code=401, detail="Not authenticated")

# ---- Pydantic Models ----
class RegisterRequest(BaseModel):
    email: str
    password: str
    name: str
    college: Optional[str] = ""
    branch: Optional[str] = ""
    year: Optional[str] = ""
    cgpa: Optional[float] = None

class LoginRequest(BaseModel):
    email: str
    password: str

class SessionRequest(BaseModel):
    session_id: str

class ResumeTextRequest(BaseModel):
    content: str
    title: Optional[str] = "Untitled Resume"
    role_tag: Optional[str] = ""

class AnalyzeRequest(BaseModel):
    model: str = "gpt-5.2"

class ApplicationCreate(BaseModel):
    company: str
    role: str
    status: str = "Applied"
    date_applied: Optional[str] = None
    notes: Optional[str] = ""

class ApplicationUpdate(BaseModel):
    company: Optional[str] = None
    role: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None

class CompanyCreate(BaseModel):
    name: str
    role_types: List[str] = []
    prep_material: Optional[str] = ""
    difficulty: Optional[str] = "Medium"

class CompanyUpdate(BaseModel):
    name: Optional[str] = None
    role_types: Optional[List[str]] = None
    prep_material: Optional[str] = None
    difficulty: Optional[str] = None

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    college: Optional[str] = None
    branch: Optional[str] = None
    year: Optional[str] = None
    cgpa: Optional[float] = None

class SkillGapRequest(BaseModel):
    resume_id: str
    target_company: Optional[str] = ""
    target_role: Optional[str] = ""
    model: str = "gpt-5.2"

class SectionData(BaseModel):
    section: str
    content: str
    allocated_lines: int = 0
    min_lines: int = 2
    priority: float = 0.5
    locked: bool = False

class ParseSectionsRequest(BaseModel):
    model: str = "gpt-5.2"

class OptimizeRequest(BaseModel):
    sections: List[SectionData]
    total_lines: int = 45
    target_role: Optional[str] = ""
    role_tag: Optional[str] = ""
    jd_text: Optional[str] = ""
    model: str = "gpt-5.2"

class JDMatchRequest(BaseModel):
    resume_id: str
    job_description: str
    model: str = "gpt-5.2"

class ResumeVersionCreate(BaseModel):
    name: str
    content: str
    notes: Optional[str] = ""
    role_tag: Optional[str] = ""
    version_type: Optional[str] = "user_edited"
    is_default: Optional[bool] = False

class RecruiterReviewRequest(BaseModel):
    target_company: Optional[str] = ""
    target_role: Optional[str] = ""
    model: str = "gpt-5.2"

# ---- AUTH ROUTES ----
@api_router.post("/auth/register")
async def register(req: RegisterRequest, response: FastAPIResponse):
    email = req.email.strip().lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user_doc = {
        "user_id": user_id, "email": email,
        "password_hash": hash_password(req.password),
        "name": req.name, "college": req.college or "",
        "branch": req.branch or "", "year": req.year or "",
        "cgpa": req.cgpa, "role": "user", "auth_type": "email",
        "picture": "", "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    set_auth_cookies(response, access_token, refresh_token)
    user_doc.pop("password_hash")
    user_doc.pop("_id", None)
    return user_doc

@api_router.post("/auth/login")
async def login(req: LoginRequest, request: Request, response: FastAPIResponse):
    email = req.email.strip().lower()
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    attempt = await db.login_attempts.find_one({"identifier": identifier}, {"_id": 0})
    if attempt and attempt.get("attempts", 0) >= 5:
        locked_until = attempt.get("locked_until")
        if locked_until:
            if isinstance(locked_until, str):
                locked_until = datetime.fromisoformat(locked_until)
            if locked_until.tzinfo is None:
                locked_until = locked_until.replace(tzinfo=timezone.utc)
            if locked_until > datetime.now(timezone.utc):
                raise HTTPException(status_code=429, detail="Too many failed attempts. Try again in 15 minutes.")
            else:
                await db.login_attempts.delete_one({"identifier": identifier})
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.get("password_hash"):
        raise HTTPException(status_code=401, detail="This account uses Google sign-in")
    if not verify_password(req.password, user["password_hash"]):
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"attempts": 1}, "$set": {"locked_until": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()}},
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid email or password")
    await db.login_attempts.delete_many({"identifier": identifier})
    access_token = create_access_token(user["user_id"], email)
    refresh_token = create_refresh_token(user["user_id"])
    set_auth_cookies(response, access_token, refresh_token)
    user.pop("_id", None)
    user.pop("password_hash", None)
    return user

@api_router.post("/auth/logout")
async def logout(request: Request, response: FastAPIResponse):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
        response.delete_cookie("session_token", path="/")
    return {"message": "Logged out"}

@api_router.get("/auth/me")
async def get_me(request: Request):
    return await get_current_user(request)

@api_router.post("/auth/refresh")
async def refresh_token_endpoint(request: Request, response: FastAPIResponse):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = pyjwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"user_id": payload["sub"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        access_token = create_access_token(user["user_id"], user["email"])
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
        return {"message": "Token refreshed"}
    except (pyjwt.ExpiredSignatureError, pyjwt.InvalidTokenError) as e:
        raise HTTPException(status_code=401, detail=str(e))

@api_router.post("/auth/session")
async def google_auth_session(req: SessionRequest, response: FastAPIResponse):
    try:
        resp = http_requests.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": req.session_id}, timeout=10
        )
        resp.raise_for_status()
        session_data = resp.json()
    except Exception as e:
        logger.error(f"Google auth session error: {e}")
        raise HTTPException(status_code=401, detail="Authentication failed")
    email = session_data["email"].strip().lower()
    name = session_data.get("name", "")
    picture = session_data.get("picture", "")
    session_token = session_data["session_token"]
    existing = await db.users.find_one({"email": email})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one({"email": email}, {"$set": {"name": name or existing.get("name", ""), "picture": picture}})
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id, "email": email, "name": name, "picture": picture,
            "password_hash": "", "college": "", "branch": "", "year": "",
            "cgpa": None, "role": "user", "auth_type": "google",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    await db.user_sessions.insert_one({
        "user_id": user_id, "session_token": session_token,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    response.set_cookie(key="session_token", value=session_token, httponly=True, secure=True, samesite="none", max_age=604800, path="/")
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    user.pop("password_hash", None)
    return user

@api_router.post("/auth/forgot-password")
async def forgot_password(req: ForgotPasswordRequest):
    email = req.email.strip().lower()
    user = await db.users.find_one({"email": email})
    if not user:
        return {"message": "If the email exists, a reset link has been sent"}
    token = secrets.token_urlsafe(32)
    await db.password_reset_tokens.insert_one({
        "token": token, "user_id": user["user_id"],
        "expires_at": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat(),
        "used": False, "created_at": datetime.now(timezone.utc).isoformat()
    })
    logger.info(f"Password reset token: {token}")
    return {"message": "If the email exists, a reset link has been sent"}

@api_router.post("/auth/reset-password")
async def reset_password(req: ResetPasswordRequest):
    reset = await db.password_reset_tokens.find_one({"token": req.token, "used": False})
    if not reset:
        raise HTTPException(status_code=400, detail="Invalid or expired token")
    expires_at = reset["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Token expired")
    await db.users.update_one({"user_id": reset["user_id"]}, {"$set": {"password_hash": hash_password(req.new_password)}})
    await db.password_reset_tokens.update_one({"token": req.token}, {"$set": {"used": True}})
    return {"message": "Password reset successfully"}

# ---- PROFILE ROUTES ----
@api_router.get("/profile")
async def get_profile(request: Request):
    return await get_current_user(request)

@api_router.patch("/profile")
async def update_profile(req: ProfileUpdate, request: Request):
    user = await get_current_user(request)
    update_data = {k: v for k, v in req.model_dump().items() if v is not None}
    if update_data:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": update_data})
    updated = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    updated.pop("password_hash", None)
    return updated

# ---- RESUME ROUTES ----
@api_router.post("/resume/upload-text")
async def upload_resume_text(req: ResumeTextRequest, request: Request):
    user = await get_current_user(request)
    resume_id = str(uuid.uuid4())
    doc = {
        "id": resume_id, "user_id": user["user_id"], "title": req.title,
        "content": req.content, "filename": None, "storage_path": None,
        "role_tag": req.role_tag or "", "parent_resume_id": None,
        "version_number": 1, "is_default": True, "version_type": "original",
        "score": None, "feedback": None, "model_used": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.resumes.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.post("/resume/upload-file")
async def upload_resume_file(request: Request, file: UploadFile = File(...)):
    user = await get_current_user(request)
    ext = file.filename.split(".")[-1].lower() if "." in file.filename else ""
    if ext not in ("pdf", "docx", "txt"):
        raise HTTPException(status_code=400, detail="Only PDF, DOCX, and TXT files are supported")
    file_bytes = await file.read()
    if ext == "pdf":
        content = extract_text_from_pdf(file_bytes)
    elif ext == "docx":
        content = extract_text_from_docx(file_bytes)
    else:
        content = file_bytes.decode("utf-8", errors="ignore")
    if not content.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from file")
    storage_path = f"{APP_NAME}/resumes/{user['user_id']}/{uuid.uuid4()}.{ext}"
    try:
        result = put_object(storage_path, file_bytes, file.content_type or "application/octet-stream")
        storage_path = result["path"]
    except Exception as e:
        logger.error(f"Storage upload failed: {e}")
        storage_path = None
    resume_id = str(uuid.uuid4())
    doc = {
        "id": resume_id, "user_id": user["user_id"], "title": file.filename,
        "content": content, "filename": file.filename, "storage_path": storage_path,
        "role_tag": "", "parent_resume_id": None,
        "version_number": 1, "is_default": True, "version_type": "original",
        "score": None, "feedback": None, "model_used": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.resumes.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/resume")
async def list_resumes(request: Request):
    user = await get_current_user(request)
    return await db.resumes.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)

# role-based filter + by-role grouping
@api_router.get("/resume/by-role")
async def get_resumes_by_role(request: Request):
    user = await get_current_user(request)
    resumes = await db.resumes.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    grouped = {}
    for r in resumes:
        tag = r.get("role_tag") or "Untagged"
        grouped.setdefault(tag, []).append(r)
    return grouped

@api_router.patch("/resume/{resume_id}/role-tag")
async def update_resume_role_tag(resume_id: str, request: Request):
    user = await get_current_user(request)
    body = await request.json()
    role_tag = body.get("role_tag", "")
    result = await db.resumes.update_one({"id": resume_id, "user_id": user["user_id"]}, {"$set": {"role_tag": role_tag}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Resume not found")
    return await db.resumes.find_one({"id": resume_id}, {"_id": 0})

@api_router.patch("/resume/{resume_id}/set-default")
async def set_default_resume(resume_id: str, request: Request):
    user = await get_current_user(request)
    resume = await db.resumes.find_one({"id": resume_id, "user_id": user["user_id"]}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    role_tag = resume.get("role_tag") or ""
    if role_tag:
        await db.resumes.update_many({"user_id": user["user_id"], "role_tag": role_tag}, {"$set": {"is_default": False}})
    else:
        await db.resumes.update_many({"user_id": user["user_id"], "role_tag": {"$in": ["", None]}}, {"$set": {"is_default": False}})
    await db.resumes.update_one({"id": resume_id}, {"$set": {"is_default": True}})
    return await db.resumes.find_one({"id": resume_id}, {"_id": 0})

@api_router.get("/resume/{resume_id}/export-pdf")
async def export_resume_pdf(resume_id: str, request: Request):
    user = await get_current_user(request)
    resume = await db.resumes.find_one({"id": resume_id, "user_id": user["user_id"]}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    content = resume.get("content", "")
    title = resume.get("title", "Resume")
    lines = content.split("\n")
    body_html = ""
    for line in lines:
        stripped = line.strip()
        if not stripped:
            body_html += "<div style='height:6pt'></div>"
        elif stripped == stripped.upper() and 2 < len(stripped) < 50:
            body_html += f"<h2 style='font-size:12pt;font-weight:700;border-bottom:1px solid #555;padding-bottom:2pt;margin:10pt 0 4pt'>{stripped}</h2>"
        elif stripped.startswith(("•", "-", "*")):
            body_html += f"<div style='padding-left:16pt;text-indent:-8pt'>{stripped}</div>"
        else:
            body_html += f"<div>{line}</div>"
    html = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><title>{title}</title><style>
@page{{size:A4;margin:18mm 20mm}}body{{font-family:'Segoe UI','Calibri','Arial',sans-serif;font-size:10.5pt;line-height:1.45;color:#222;max-width:170mm;margin:0 auto}}
</style></head><body>{body_html}</body></html>"""
    return FastAPIResponse(content=html, media_type="text/html", headers={"Content-Disposition": f'attachment; filename="{title}.html"'})

# IMPORTANT: /resume/compare MUST be before /resume/{resume_id} to avoid route conflict
@api_router.get("/resume/compare")
async def compare_resumes(id1: str, id2: str, request: Request):
    user = await get_current_user(request)
    r1 = await db.resumes.find_one({"id": id1, "user_id": user["user_id"]}, {"_id": 0})
    r2 = await db.resumes.find_one({"id": id2, "user_id": user["user_id"]}, {"_id": 0})
    if not r1 or not r2:
        raise HTTPException(status_code=404, detail="Resume(s) not found")
    score_delta = (r2.get("score") or 0) - (r1.get("score") or 0)
    f1 = r1.get("feedback") or {}
    f2 = r2.get("feedback") or {}
    new_strengths = [s for s in (f2.get("strengths") or []) if s not in (f1.get("strengths") or [])]
    resolved_weaknesses = [w for w in (f1.get("weaknesses") or []) if w not in (f2.get("weaknesses") or [])]
    new_weaknesses = [w for w in (f2.get("weaknesses") or []) if w not in (f1.get("weaknesses") or [])]
    return {
        "resume1": r1, "resume2": r2,
        "score_delta": score_delta,
        "new_strengths": new_strengths,
        "resolved_weaknesses": resolved_weaknesses,
        "new_weaknesses": new_weaknesses,
    }

@api_router.get("/resume/{resume_id}")
async def get_resume(resume_id: str, request: Request):
    user = await get_current_user(request)
    resume = await db.resumes.find_one({"id": resume_id, "user_id": user["user_id"]}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    return resume

@api_router.post("/resume/{resume_id}/analyze")
async def analyze_resume(resume_id: str, req: AnalyzeRequest, request: Request):
    user = await get_current_user(request)
    resume = await db.resumes.find_one({"id": resume_id, "user_id": user["user_id"]}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    if req.model not in MODEL_MAP:
        raise HTTPException(status_code=400, detail=f"Invalid model. Choose from: {list(MODEL_MAP.keys())}")
    provider, model_name = MODEL_MAP[req.model]
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"resume-{uuid.uuid4()}",
            system_message="You are an expert resume reviewer for campus placement preparation. Always respond with valid JSON only, no markdown."
        )
        chat.with_model(provider, model_name)
        prompt = f"""Analyze the following resume for a student preparing for campus placements. Respond ONLY with this JSON format, nothing else:
{{"score": <number 0-100>, "strengths": ["s1", "s2", "s3"], "weaknesses": ["w1", "w2", "w3"], "improvements": ["i1", "i2", "i3"], "summary": "2-3 sentence assessment"}}

Resume:
{resume['content'][:4000]}"""
        response_text = await chat.send_message(UserMessage(text=prompt))
        try:
            json_start = response_text.index('{')
            json_end = response_text.rindex('}') + 1
            feedback = json.loads(response_text[json_start:json_end])
        except Exception:
            feedback = {"score": 50, "strengths": ["Resume submitted"], "weaknesses": ["Could not parse detailed feedback"], "improvements": ["Try again"], "summary": response_text[:500]}
        score = feedback.get("score", 50)
        await db.resumes.update_one({"id": resume_id}, {"$set": {"score": score, "feedback": feedback, "model_used": req.model}})
        updated = await db.resumes.find_one({"id": resume_id}, {"_id": 0})
        return updated
    except Exception as e:
        logger.error(f"LLM analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

@api_router.delete("/resume/{resume_id}")
async def delete_resume(resume_id: str, request: Request):
    user = await get_current_user(request)
    result = await db.resumes.delete_one({"id": resume_id, "user_id": user["user_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Resume not found")
    return {"message": "Resume deleted"}

# ---- SKILL GAP ANALYZER ----
@api_router.post("/skills/analyze")
async def analyze_skill_gaps(req: SkillGapRequest, request: Request):
    user = await get_current_user(request)
    resume = await db.resumes.find_one({"id": req.resume_id, "user_id": user["user_id"]}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    if req.model not in MODEL_MAP:
        raise HTTPException(status_code=400, detail=f"Invalid model. Choose from: {list(MODEL_MAP.keys())}")
    provider, model_name = MODEL_MAP[req.model]
    target_info = f"for the role of {req.target_role}" if req.target_role else ""
    if req.target_company:
        target_info += f" at {req.target_company}"
    if not target_info:
        target_info = "for a general software engineering role at a top tech company"
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"skills-{uuid.uuid4()}",
            system_message="You are an expert career advisor for campus placement preparation. Always respond with valid JSON only, no markdown."
        )
        chat.with_model(provider, model_name)
        prompt = f"""Analyze the skill gaps in this resume {target_info}. Respond ONLY with this JSON, nothing else:
{{"current_skills": ["skill1", "skill2", ...], "required_skills": ["skill1", "skill2", ...], "skill_gaps": ["missing_skill1", "missing_skill2", ...], "recommendations": [{{"skill": "skill_name", "priority": "high", "action": "what to do to learn this"}}, ...], "match_percentage": <0-100>, "summary": "2-3 sentence gap assessment"}}

Resume:
{resume['content'][:4000]}"""
        response_text = await chat.send_message(UserMessage(text=prompt))
        try:
            json_start = response_text.index('{')
            json_end = response_text.rindex('}') + 1
            analysis = json.loads(response_text[json_start:json_end])
        except Exception:
            analysis = {"current_skills": [], "required_skills": [], "skill_gaps": ["Could not parse"], "recommendations": [], "match_percentage": 50, "summary": response_text[:500]}
        doc = {
            "id": str(uuid.uuid4()), "user_id": user["user_id"], "resume_id": req.resume_id,
            "target_company": req.target_company or "", "target_role": req.target_role or "",
            "model_used": req.model, "analysis": analysis,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.skill_analyses.insert_one(doc)
        doc.pop("_id", None)
        return doc
    except Exception as e:
        logger.error(f"Skill gap analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

@api_router.get("/skills")
async def list_skill_analyses(request: Request):
    user = await get_current_user(request)
    return await db.skill_analyses.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)

# ---- RESUME OPTIMIZER (CROE) ----
@api_router.post("/resume/{resume_id}/parse-sections")
async def parse_resume_sections(resume_id: str, req: ParseSectionsRequest, request: Request):
    user = await get_current_user(request)
    resume = await db.resumes.find_one({"id": resume_id, "user_id": user["user_id"]}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    if req.model not in MODEL_MAP:
        raise HTTPException(status_code=400, detail="Invalid model")
    provider, model_name = MODEL_MAP[req.model]
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"parse-{uuid.uuid4()}",
            system_message="You are a resume structure parser. Always respond with valid JSON only, no markdown."
        )
        chat.with_model(provider, model_name)
        prompt = f"""Parse the following resume into sections. For each section, count the number of lines of content.
Respond ONLY with this JSON array, nothing else:
[{{"section": "Section Name", "content": "full text content of the section", "allocated_lines": <number of lines>, "min_lines": 2, "priority": <0.0-1.0 based on importance for placement: Experience=1.0, Projects=0.9, Skills=0.7, Education=0.6, Others=0.4>, "locked": false}}]

Common sections: Contact/Header, Summary/Objective, Experience, Projects, Skills, Education, Certifications, Achievements, Extracurriculars.
If a section doesn't exist, don't include it. Count lines by actual content lines, not blank lines.

Resume:
{resume['content'][:5000]}"""
        response_text = await chat.send_message(UserMessage(text=prompt))
        try:
            json_start = response_text.index('[')
            json_end = response_text.rindex(']') + 1
            sections = json.loads(response_text[json_start:json_end])
        except Exception:
            lines = resume['content'].split('\n')
            sections = [{"section": "Full Resume", "content": resume['content'], "allocated_lines": len(lines), "min_lines": 5, "priority": 1.0, "locked": False}]
        total_lines = sum(s.get("allocated_lines", 0) for s in sections)
        return {"resume_id": resume_id, "sections": sections, "total_lines": total_lines}
    except Exception as e:
        logger.error(f"Parse sections error: {e}")
        raise HTTPException(status_code=500, detail=f"Parsing failed: {str(e)}")

@api_router.post("/resume/{resume_id}/optimize")
async def optimize_resume(resume_id: str, req: OptimizeRequest, request: Request):
    user = await get_current_user(request)
    resume = await db.resumes.find_one({"id": resume_id, "user_id": user["user_id"]}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    if req.model not in MODEL_MAP:
        raise HTTPException(status_code=400, detail="Invalid model")
    provider, model_name = MODEL_MAP[req.model]
    current_total = sum(s.allocated_lines for s in req.sections)
    locked_sections = [s for s in req.sections if s.locked]
    sections_text = "\n\n".join([f"### {s.section} (Lines: {s.allocated_lines}, Priority: {s.priority}, Locked: {s.locked})\n{s.content}" for s in req.sections])
    role_context = f" targeting the role of {req.target_role}" if req.target_role else ""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"optimize-{uuid.uuid4()}",
            system_message="You are editing a resume under strict constraints. Always respond with valid JSON only, no markdown."
        )
        chat.with_model(provider, model_name)
        prompt = f"""You are editing a resume under strict constraints{role_context}:
- Total lines must be at most {req.total_lines} (currently {current_total})
- Format must not change (same structure, just content edits)
- You may redistribute lines across UNLOCKED sections
- Locked sections ({', '.join(s.section for s in locked_sections) or 'none'}) CANNOT be changed
- Prioritize higher-priority sections (Experience > Projects > Skills > Education)
- Remove or compress low-impact content if needed to fit
- Maximize impact, clarity, and ATS keyword relevance
- Score each bullet/line for impact (metrics, action verbs, keyword match)

For each section, provide optimized content that fits within the line budget.
Respond ONLY with this JSON, nothing else:
{{"sections": [{{"section": "Name", "original_lines": <int>, "optimized_lines": <int>, "content": "optimized content", "changes": ["description of what changed"]}}], "total_lines_used": <int>, "compression_summary": "brief summary of changes made", "bullet_scores": [{{"text": "bullet text", "score": <0.0-1.0>}}]}}

Resume Sections:
{sections_text}"""
        response_text = await chat.send_message(UserMessage(text=prompt))
        try:
            json_start = response_text.index('{')
            json_end = response_text.rindex('}') + 1
            result = json.loads(response_text[json_start:json_end])
        except Exception:
            result = {"sections": [], "total_lines_used": current_total, "compression_summary": "Could not parse optimization result", "bullet_scores": []}
        doc = {
            "id": str(uuid.uuid4()), "user_id": user["user_id"], "resume_id": resume_id,
            "original_sections": [s.model_dump() for s in req.sections],
            "optimized": result, "total_lines_target": req.total_lines,
            "model_used": req.model, "target_role": req.target_role or "",
            "role_tag": req.role_tag or "", "jd_text": req.jd_text or "",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.resume_optimizations.insert_one(doc)
        doc.pop("_id", None)
        # #1 CRITICAL: Create NEW resume object from optimized output
        optimized_content = "\n\n".join(f"## {s['section']}\n{s['content']}" for s in (result.get("sections") or []) if s.get("content"))
        if optimized_content.strip():
            parent = resume
            role_tag = req.role_tag or parent.get("role_tag") or ""
            parent_id = parent.get("parent_resume_id") or resume_id
            ver_count = await db.resumes.count_documents({"user_id": user["user_id"], "parent_resume_id": parent_id}) + 1
            new_resume_id = str(uuid.uuid4())
            new_doc = {
                "id": new_resume_id, "user_id": user["user_id"],
                "title": f"{parent.get('title','Resume')} - Optimized v{ver_count}",
                "content": optimized_content, "filename": None, "storage_path": None,
                "role_tag": role_tag, "parent_resume_id": parent_id,
                "version_number": ver_count + 1, "is_default": False,
                "version_type": "system_generated",
                "score": None, "feedback": None, "model_used": req.model,
                "jd_text": req.jd_text or "", "jd_keywords": "",
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.resumes.insert_one(new_doc)
            new_doc.pop("_id", None)
            doc["new_resume_id"] = new_resume_id
        return doc
    except Exception as e:
        logger.error(f"Optimization error: {e}")
        raise HTTPException(status_code=500, detail=f"Optimization failed: {str(e)}")

@api_router.get("/resume/{resume_id}/optimizations")
async def list_optimizations(resume_id: str, request: Request):
    user = await get_current_user(request)
    return await db.resume_optimizations.find(
        {"user_id": user["user_id"], "resume_id": resume_id}, {"_id": 0}
    ).sort("created_at", -1).to_list(20)

# ---- JD MATCHING ----
@api_router.post("/jd/match")
async def match_jd(req: JDMatchRequest, request: Request):
    user = await get_current_user(request)
    resume = await db.resumes.find_one({"id": req.resume_id, "user_id": user["user_id"]}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    if req.model not in MODEL_MAP:
        raise HTTPException(status_code=400, detail="Invalid model")
    provider, model_name = MODEL_MAP[req.model]
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"jd-{uuid.uuid4()}",
            system_message="You are an ATS and resume-JD matching expert. Always respond with valid JSON only, no markdown."
        )
        chat.with_model(provider, model_name)
        prompt = f"""Compare this resume against the job description. Respond ONLY with this JSON:
{{"ats_score": <0-100>, "keyword_matches": ["keyword1", "keyword2"], "missing_keywords": ["keyword1", "keyword2"], "strong_matches": [{{"keyword": "kw", "context": "where it appears in resume"}}], "weak_areas": ["area1", "area2"], "optimized_bullets": [{{"original": "original bullet text", "optimized": "ATS-optimized rewrite", "keywords_added": ["kw1"]}}], "summary": "2-3 sentence assessment of fit", "recommendation": "strong_match|moderate_match|weak_match"}}

Resume:
{resume['content'][:3500]}

Job Description:
{req.job_description[:2000]}"""
        response_text = await chat.send_message(UserMessage(text=prompt))
        try:
            json_start = response_text.index('{')
            json_end = response_text.rindex('}') + 1
            analysis = json.loads(response_text[json_start:json_end])
        except Exception:
            analysis = {"ats_score": 50, "keyword_matches": [], "missing_keywords": [], "strong_matches": [], "weak_areas": [], "optimized_bullets": [], "summary": response_text[:500], "recommendation": "moderate_match"}
        doc = {
            "id": str(uuid.uuid4()), "user_id": user["user_id"], "resume_id": req.resume_id,
            "job_description": req.job_description[:2000], "model_used": req.model, "analysis": analysis,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.jd_matches.insert_one(doc)
        doc.pop("_id", None)
        return doc
    except Exception as e:
        logger.error(f"JD match error: {e}")
        raise HTTPException(status_code=500, detail=f"Matching failed: {str(e)}")

@api_router.get("/jd/history")
async def list_jd_matches(request: Request):
    user = await get_current_user(request)
    return await db.jd_matches.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)

# ---- RESUME VERSIONS ----
@api_router.post("/resume/{resume_id}/versions")
async def create_version(resume_id: str, req: ResumeVersionCreate, request: Request):
    user = await get_current_user(request)
    resume = await db.resumes.find_one({"id": resume_id, "user_id": user["user_id"]}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    version_num = await db.resume_versions.count_documents({"resume_id": resume_id, "user_id": user["user_id"]}) + 1
    # If marking as default, unset previous defaults for same role
    if req.is_default:
        role_tag = req.role_tag or resume.get("role_tag") or ""
        await db.resume_versions.update_many(
            {"user_id": user["user_id"], "resume_id": resume_id, "role_tag": role_tag},
            {"$set": {"is_default": False}}
        )
    doc = {
        "id": str(uuid.uuid4()), "user_id": user["user_id"], "resume_id": resume_id,
        "version": version_num, "name": req.name or f"Version {version_num}",
        "content": req.content, "notes": req.notes or "",
        "role_tag": req.role_tag or resume.get("role_tag") or "",
        "version_type": req.version_type or "user_edited",
        "is_default": req.is_default or False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.resume_versions.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/resume/{resume_id}/versions")
async def list_versions(resume_id: str, request: Request):
    user = await get_current_user(request)
    return await db.resume_versions.find(
        {"user_id": user["user_id"], "resume_id": resume_id}, {"_id": 0}
    ).sort("version", -1).to_list(50)

# ---- RECRUITER FEEDBACK SIMULATION ----
@api_router.post("/resume/{resume_id}/recruiter-review")
async def recruiter_review(resume_id: str, req: RecruiterReviewRequest, request: Request):
    user = await get_current_user(request)
    resume = await db.resumes.find_one({"id": resume_id, "user_id": user["user_id"]}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    if req.model not in MODEL_MAP:
        raise HTTPException(status_code=400, detail="Invalid model")
    provider, model_name = MODEL_MAP[req.model]
    target = ""
    if req.target_company:
        target += f" at {req.target_company}"
    if req.target_role:
        target += f" for the {req.target_role} role"
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"recruiter-{uuid.uuid4()}",
            system_message="You are a senior technical recruiter at a top tech company with 10+ years of hiring experience. Always respond with valid JSON only, no markdown."
        )
        chat.with_model(provider, model_name)
        prompt = f"""You are reviewing this resume as a senior recruiter{target}. Give detailed, honest feedback as if you were screening this candidate. Respond ONLY with this JSON:
{{"decision": "shortlist|maybe|reject", "confidence": <0-100>, "first_impression": "What catches your eye in 5 seconds", "screening_time_seconds": <realistic 6-30>, "strengths": [{{"point": "strength", "impact": "high|medium|low"}}], "concerns": [{{"point": "concern", "severity": "critical|moderate|minor"}}], "questions_for_candidate": ["question1", "question2"], "compared_to_pool": "How this resume ranks vs typical applicant pool (top 10%, top 25%, average, below average)", "specific_feedback": [{{"section": "section name", "feedback": "detailed feedback", "suggestion": "what to change"}}], "would_recommend_to_hiring_manager": true/false, "summary": "3-4 sentence recruiter assessment"}}

Resume:
{resume['content'][:4000]}"""
        response_text = await chat.send_message(UserMessage(text=prompt))
        try:
            json_start = response_text.index('{')
            json_end = response_text.rindex('}') + 1
            review = json.loads(response_text[json_start:json_end])
        except Exception:
            review = {"decision": "maybe", "confidence": 50, "first_impression": "Could not parse", "screening_time_seconds": 15, "strengths": [], "concerns": [], "questions_for_candidate": [], "compared_to_pool": "Unknown", "specific_feedback": [], "would_recommend_to_hiring_manager": False, "summary": response_text[:500]}
        doc = {
            "id": str(uuid.uuid4()), "user_id": user["user_id"], "resume_id": resume_id,
            "target_company": req.target_company or "", "target_role": req.target_role or "",
            "model_used": req.model, "review": review,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.recruiter_reviews.insert_one(doc)
        doc.pop("_id", None)
        return doc
    except Exception as e:
        logger.error(f"Recruiter review error: {e}")
        raise HTTPException(status_code=500, detail=f"Review failed: {str(e)}")

@api_router.get("/recruiter-reviews")
async def list_recruiter_reviews(request: Request):
    user = await get_current_user(request)
    return await db.recruiter_reviews.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)

# ---- APPLICATION ROUTES ----
@api_router.post("/applications")
async def create_application(req: ApplicationCreate, request: Request):
    user = await get_current_user(request)
    app_id = str(uuid.uuid4())
    now_iso = datetime.now(timezone.utc).isoformat()
    doc = {
        "id": app_id, "user_id": user["user_id"],
        "company": req.company, "role": req.role, "status": req.status,
        "date_applied": req.date_applied or datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "notes": req.notes or "",
        "status_history": [{"status": req.status, "date": now_iso, "note": "Application created"}],
        "created_at": now_iso,
        "updated_at": now_iso
    }
    await db.applications.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/applications")
async def list_applications(request: Request):
    user = await get_current_user(request)
    return await db.applications.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)

@api_router.patch("/applications/{app_id}")
async def update_application(app_id: str, req: ApplicationUpdate, request: Request):
    user = await get_current_user(request)
    existing = await db.applications.find_one({"id": app_id, "user_id": user["user_id"]}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Application not found")
    update_data = {k: v for k, v in req.model_dump().items() if v is not None}
    now_iso = datetime.now(timezone.utc).isoformat()
    update_data["updated_at"] = now_iso
    ops = {"$set": update_data}
    if req.status and req.status != existing.get("status"):
        ops["$push"] = {"status_history": {"status": req.status, "date": now_iso, "note": f"Status changed from {existing.get('status', 'Unknown')} to {req.status}"}}
    await db.applications.update_one({"id": app_id, "user_id": user["user_id"]}, ops)
    return await db.applications.find_one({"id": app_id}, {"_id": 0})

@api_router.delete("/applications/{app_id}")
async def delete_application(app_id: str, request: Request):
    user = await get_current_user(request)
    result = await db.applications.delete_one({"id": app_id, "user_id": user["user_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Application not found")
    return {"message": "Application deleted"}

# ---- COMPANY ROUTES ----
@api_router.get("/companies")
async def list_companies(request: Request):
    user = await get_current_user(request)
    return await db.companies.find(
        {"$or": [{"is_admin_seeded": True}, {"created_by": user["user_id"]}]}, {"_id": 0}
    ).sort("name", 1).to_list(500)

@api_router.post("/companies")
async def create_company(req: CompanyCreate, request: Request):
    user = await get_current_user(request)
    doc = {
        "id": str(uuid.uuid4()), "name": req.name,
        "role_types": req.role_types, "prep_material": req.prep_material or "",
        "difficulty": req.difficulty or "Medium", "is_admin_seeded": False,
        "created_by": user["user_id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.companies.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.patch("/companies/{company_id}")
async def update_company(company_id: str, req: CompanyUpdate, request: Request):
    user = await get_current_user(request)
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    if company.get("is_admin_seeded") and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Cannot edit admin-seeded companies")
    update_data = {k: v for k, v in req.model_dump().items() if v is not None}
    if update_data:
        await db.companies.update_one({"id": company_id}, {"$set": update_data})
    return await db.companies.find_one({"id": company_id}, {"_id": 0})

@api_router.delete("/companies/{company_id}")
async def delete_company(company_id: str, request: Request):
    user = await get_current_user(request)
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    if company.get("is_admin_seeded") and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Cannot delete admin-seeded companies")
    await db.companies.delete_one({"id": company_id})
    return {"message": "Company deleted"}

# ---- DASHBOARD ROUTES ----
@api_router.get("/dashboard")
async def get_dashboard(request: Request):
    user = await get_current_user(request)
    uid = user["user_id"]
    apps = await db.applications.find({"user_id": uid}, {"_id": 0}).to_list(500)
    total_apps = len(apps)
    status_breakdown = {}
    for a in apps:
        s = a.get("status", "Unknown")
        status_breakdown[s] = status_breakdown.get(s, 0) + 1
    all_resumes = await db.resumes.find({"user_id": uid}, {"_id": 0}).sort("created_at", -1).to_list(500)
    resumes_by_role = {}
    for r in all_resumes:
        tag = r.get("role_tag") or "Untagged"
        resumes_by_role.setdefault(tag, []).append({"id": r["id"], "title": r.get("title"), "score": r.get("score"), "is_default": r.get("is_default", False), "version_type": r.get("version_type", "original"), "version_number": r.get("version_number", 1)})
    scored = [r for r in all_resumes if r.get("score") is not None]
    latest_score = scored[0]["score"] if scored else None
    recent_apps = sorted(apps, key=lambda x: x.get("created_at", ""), reverse=True)[:5]
    return {
        "total_applications": total_apps,
        "status_breakdown": status_breakdown,
        "total_resumes": len(all_resumes),
        "latest_resume_score": latest_score,
        "recent_applications": recent_apps,
        "resumes_by_role": resumes_by_role,
        "user": user
    }

# ---- MODELS LIST ----
@api_router.get("/models")
async def list_models():
    return [
        {"id": "gpt-5.2", "label": "GPT-5.2", "provider": "OpenAI"},
        {"id": "claude-sonnet-4.5", "label": "Claude Sonnet 4.5", "provider": "Anthropic"},
        {"id": "gemini-3-flash", "label": "Gemini 3 Flash", "provider": "Google"},
    ]

# ---- STARTUP ----
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.user_sessions.create_index("session_token")
    await db.resumes.create_index("user_id")
    await db.applications.create_index("user_id")
    await db.skill_analyses.create_index("user_id")

    admin_email = os.environ.get("ADMIN_EMAIL", "admin@example.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "user_id": f"user_{uuid.uuid4().hex[:12]}",
            "email": admin_email, "password_hash": hash_password(admin_password),
            "name": "Admin", "college": "", "branch": "", "year": "",
            "cgpa": None, "role": "admin", "auth_type": "email", "picture": "",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    elif not verify_password(admin_password, existing.get("password_hash", "")):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})

    seed_companies = [
        {"name": "Google", "role_types": ["SDE", "SWE", "ML Engineer"], "prep_material": "Focus on DSA, System Design, and Behavioral. Practice LeetCode medium-hard. Google values clean code and scalability.", "difficulty": "Hard"},
        {"name": "Microsoft", "role_types": ["SDE", "PM", "Data Scientist"], "prep_material": "Strong DSA fundamentals. System design for senior roles. Values problem-solving and collaboration.", "difficulty": "Hard"},
        {"name": "Amazon", "role_types": ["SDE", "SDE-II", "Data Engineer"], "prep_material": "Leadership Principles are critical. Behavioral with STAR method. DSA focus on arrays, trees, graphs.", "difficulty": "Hard"},
        {"name": "TCS", "role_types": ["Systems Engineer", "Digital Lead"], "prep_material": "Aptitude + basic coding. Java, Python fundamentals. Good communication skills needed.", "difficulty": "Easy"},
        {"name": "Infosys", "role_types": ["Systems Engineer", "Power Programmer"], "prep_material": "Aptitude (InfyTQ), basic coding, OOP concepts. Practice on HackerRank.", "difficulty": "Easy"},
        {"name": "Wipro", "role_types": ["Project Engineer", "WILP"], "prep_material": "Aptitude test, basic coding, verbal ability. Focus on fundamentals.", "difficulty": "Easy"},
        {"name": "Flipkart", "role_types": ["SDE", "Backend Engineer"], "prep_material": "Strong DSA. Machine coding rounds. Focus on Java/Python. System design important.", "difficulty": "Hard"},
        {"name": "Deloitte", "role_types": ["Analyst", "Consultant"], "prep_material": "Case studies, aptitude, group discussions. Strong communication and analytical skills.", "difficulty": "Medium"},
    ]
    for c in seed_companies:
        if not await db.companies.find_one({"name": c["name"], "is_admin_seeded": True}):
            await db.companies.insert_one({"id": str(uuid.uuid4()), "is_admin_seeded": True, "created_by": "admin", "created_at": datetime.now(timezone.utc).isoformat(), **c})

    try:
        init_storage()
        logger.info("Object storage initialized")
    except Exception as e:
        logger.warning(f"Storage init failed (non-fatal): {e}")

    # Write test credentials
    Path("/app/memory").mkdir(exist_ok=True)
    Path("/app/memory/test_credentials.md").write_text(
        f"# Test Credentials\n\n## Admin\n- Email: {admin_email}\n- Password: {admin_password}\n- Role: admin\n\n## Auth Endpoints\n- POST /api/auth/register\n- POST /api/auth/login\n- POST /api/auth/logout\n- GET /api/auth/me\n- POST /api/auth/session (Google)\n"
    )
    logger.info("Startup complete")

@app.on_event("shutdown")
async def shutdown():
    client.close()

app.include_router(api_router)

frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_url, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
