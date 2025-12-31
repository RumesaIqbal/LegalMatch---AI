# main.py - Fixed Version with Proper Precedents Integration
import json
from typing import Optional, List
from pathlib import Path
from datetime import datetime, timedelta
from fastapi import FastAPI, HTTPException, Query
import pandas as pd
import oracledb
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
# Fixed import - make sure precedents_router is properly imported
from precedents import router as precedents_router
from apscheduler.schedulers.background import BackgroundScheduler

from recommender import LawyerRecommender
from data import register_user, authenticate_user, check_email_availability

BASE_DIR = Path(__file__).parent
TEMPLATES_DIR = BASE_DIR / "templates"

app = FastAPI(title="LegalMatch AI API")
templates = Jinja2Templates(directory=str(TEMPLATES_DIR))

# -------- CORS Middleware --------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# -------- Include Precedents Router --------
# Fixed: Include at the root level without prefix to maintain previous behavior
app.include_router(precedents_router)
# ------------------------------
# Oracle DB Connection
# ------------------------------
def get_connection():
    oracledb.init_oracle_client(
        lib_dir=r"C:\Users\Tesla Laptops\Downloads\instantclient-basiclite-windows.x64-21.19.0.0.0dbru\instantclient_21_19"
    )
    return oracledb.connect(
        user="PROJECT",
        password="fast",
        dsn="localhost/xe"
    )



# ------------------------------
# Helper Functions
# ------------------------------
def safe_str(val):
    return str(val) if val is not None else ""

def to_int_safe(val):
    try:
        return int(val)
    except:
        return 0

def to_float_safe(val):
    try:
        return float(str(val).replace("%", ""))
    except:
        return 0

def handle_lob_value(value):
    """Convert Oracle LOB objects to strings"""
    if value is None:
        return ""
    elif hasattr(value, 'read'):
        # This is a LOB object, read its content
        try:
            return value.read()
        except:
            return str(value)
    else:
        return value

# ---------- Pydantic Models for Authentication ----------
class AdminLoginRequest(BaseModel):
    email: str
    password: str

class AdminLoginResponse(BaseModel):
    success: bool
    message: str
    admin_id: Optional[int] = None
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None

# ---------- Authentication Endpoints ----------

@app.post("/api/admin/login", response_model=AdminLoginResponse)
async def admin_login(login_data: AdminLoginRequest):
    """Admin login endpoint"""
    conn = None
    cursor = None
    try:
        print(f"=== Admin login attempt for: {login_data.email} ===")
        
        conn = get_connection()
        cursor = conn.cursor()

        # Debug: Check what admins exist
        cursor.execute("SELECT ADMINID, NAME, EMAIL, ROLE, PASSWORD FROM ADMIN")
        all_admins = cursor.fetchall()
        print(f"All admins in database: {all_admins}")

        # Check if admin exists with this email and password
        cursor.execute("""
            SELECT ADMINID, NAME, EMAIL, ROLE 
            FROM ADMIN 
            WHERE EMAIL = :1 AND PASSWORD = :2
        """, (login_data.email, login_data.password))
        
        admin_result = cursor.fetchone()
        
        if admin_result:
            admin_id, name, email, role = admin_result
            print(f"✅ Admin login successful: {name} (ID: {admin_id})")
            
            return AdminLoginResponse(
                success=True,
                message="Login successful",
                admin_id=admin_id,
                name=safe_str(name),
                email=safe_str(email),
                role=safe_str(role)
            )
        else:
            print(f"❌ Admin login failed for: {login_data.email}")
            # Check if email exists but password is wrong
            cursor.execute("SELECT COUNT(*) FROM ADMIN WHERE EMAIL = :1", (login_data.email,))
            email_exists = cursor.fetchone()[0] > 0
            if email_exists:
                return AdminLoginResponse(
                    success=False,
                    message="Invalid password"
                )
            else:
                return AdminLoginResponse(
                    success=False,
                    message="Admin email not found"
                )
            
    except Exception as e:
        print(f"=== ADMIN LOGIN ERROR ===")
        print(f"Error type: {type(e).__name__}")
        print(f"Error message: {str(e)}")
        return AdminLoginResponse(
            success=False,
            message=f"Login failed: {str(e)}"
        )
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# Also add these additional admin endpoints that your frontend might need:

@app.get("/api/admin/check-email/{email}")
async def check_admin_email(email: str):
    """Check if admin email exists"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("SELECT COUNT(*) FROM ADMIN WHERE EMAIL = :1", (email,))
        email_exists = cursor.fetchone()[0] > 0

        return {
            "available": not email_exists,
            "email": email
        }
        
    except Exception as e:
        return {
            "available": False,
            "error": str(e)
        }
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.get("/api/admin/profile/{admin_id}")
async def get_admin_profile(admin_id: int):
    """Get admin profile by ID"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT ADMINID, NAME, EMAIL, ROLE 
            FROM ADMIN 
            WHERE ADMINID = :1
        """, (admin_id,))
        
        admin_result = cursor.fetchone()
        
        if not admin_result:
            raise HTTPException(status_code=404, detail="Admin not found")
        
        columns = [col[0] for col in cursor.description]
        admin_data = {}
        for i, col_name in enumerate(columns):
            admin_data[col_name.lower()] = admin_result[i]
        
        return {
            "success": True,
            "admin": admin_data
        }
        
    except HTTPException:
        raise
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
# ------------------------------
# Data Normalizers
# ------------------------------
def normalize_client(row, columns):
    data = {col.upper(): val for col, val in zip(columns, row)}
    return {
        "ClientID": data.get("CLIENTID", ""),
        "Name": safe_str(data.get("NAME", "")),
        "Email": safe_str(data.get("EMAIL", "")),
        "Phone": safe_str(data.get("PHONE", "")),
        "Address": safe_str(data.get("ADDRESS", ""))
    }

def normalize_lawyer(row, columns):
    data = {col.upper(): val for col, val in zip(columns, row)}
    success_rate = str(data.get("SUCCESSRATE") or "0").replace("%","")

    return {
        "LawyerID": data.get("LAWYERID", ""),
        "Name": safe_str(data.get("NAME", "")),
        "Specialization": safe_str(data.get("SPECIALIZATION", "")),
        "City": safe_str(data.get("CITY", "")),
        "CasesHandled": to_int_safe(data.get("CASESHANDLED")),
        "HourlyRate": to_float_safe(data.get("HOURLYRATE")),
        "SuccessRate": to_float_safe(success_rate),
        "Experience": safe_str(data.get("EXPERIENCE")),
        "Education": safe_str(data.get("EDUCATION")),
        "Languages": safe_str(data.get("LANGUAGES")),
        "Description": safe_str(data.get("DESCRIPTION")),
        "Email": safe_str(data.get("EMAIL")),
        "Phone": safe_str(data.get("PHONE")),
        "Address": safe_str(data.get("ADDRESS")),
        "Availability": safe_str(data.get("AVAILABILITY")),
        "ratingscore": to_int_safe(data.get("RATINGSCORE"))
    }

def normalize_case(row, columns):
    data = {col.upper(): val for col, val in zip(columns, row)}
    return {
        "CaseID": data.get("CASEID", ""),
        "ClientID": data.get("CLIENTID", ""),
        "LawyerID": data.get("LAWYERID", ""),
        "Status": safe_str(data.get("STATUS", "")),
        "Title": safe_str(data.get("TITLE", "")),
        "Description": safe_str(data.get("DESCRIPTION", "")),
        "StartDate": safe_str(data.get("STARTDATE")),
        "EndDate": safe_str(data.get("ENDDATE"))
    }

def normalize_invoice(row, columns):
    data = {col.upper(): val for col, val in zip(columns, row)}
    return {
        "InvoiceID": data.get("INVOICEID", ""),
        "CaseID": data.get("CASEID", ""),
        "Amount": to_float_safe(data.get("AMOUNT")),
        "Status": safe_str(data.get("STATUS", "")),
        "ClientName": safe_str(data.get("CLIENTNAME", "")),
        "LawyerName": safe_str(data.get("LAWYERNAME", ""))
    }

def normalize_admin(row, columns):
    data = {col.upper(): val for col, val in zip(columns, row)}
    return {
        "AdminID": data.get("ADMINID", ""),
        "Name": safe_str(data.get("NAME", "")),
        "Email": safe_str(data.get("EMAIL", "")),
        "Role": safe_str(data.get("ROLE", ""))
    }

# ---------------- Load Data from DB ----------------
def load_lawyers_from_db():
    try:
        conn = get_connection()
        df = pd.read_sql("SELECT * FROM LAWYER", conn)
        conn.close()
        # Normalize column names to match what recommender expects
        df.columns = [col.title() for col in df.columns]
        # Ensure exact match for 'LawyerID'
        if 'Lawyerid' in df.columns:
            df.rename(columns={'Lawyerid': 'LawyerID'}, inplace=True)
        print(f"Loaded {len(df)} lawyers with columns: {df.columns.tolist()}")
        return df
    except Exception as e:
        print("Error loading lawyers from DB:", e)
        return pd.DataFrame()

def load_clients_from_db():
    try:
        conn = get_connection()
        df = pd.read_sql("SELECT * FROM CLIENT", conn)
        conn.close()
        df.columns = [col.title() for col in df.columns]
        return df
    except Exception as e:
        print("Error loading clients:", e)
        return pd.DataFrame()

def load_admin_from_db():
    try:
        conn = get_connection()
        df = pd.read_sql("SELECT * FROM ADMIN", conn)
        conn.close()
        df.columns = [col.title() for col in df.columns]
        return df
    except Exception as e:
        print("Error loading admin:", e)
        return pd.DataFrame()

# ---------------- Transform DB -> Clean Format ----------------
def transform_lawyer_db_to_csv_like(df):
    expected_cols = [
        "LawyerID", "Name", "Specialization", "City", "RatingScore",
        "Experience", "Education", "Languages", "Description",
        "HourlyRate", "CasesHandled", "SuccessRate", "Email",
        "Phone", "Address", "Availability", "Password"
    ]

    # Add missing columns
    for col in expected_cols:
        if col not in df.columns:
            df[col] = ""

    # Numeric columns
    numeric_cols = ["RatingScore", "Experience", "HourlyRate", "CasesHandled", "SuccessRate"]
    for col in numeric_cols:
        df[col] = pd.to_numeric(df.get(col, 0), errors='coerce').fillna(0)

    # String columns
    str_cols = ["Name", "Specialization", "City", "Education", "Languages", 
                "Description", "Address", "Availability", "Password"]
    for col in str_cols:
        df[col] = df[col].fillna("").astype(str).str.strip()

    # Fill missing strings with defaults
    defaults = {
        "Name": "Lawyer",
        "Specialization": "General Law",
        "City": "Unknown City",
        "Education": "Law Degree",
        "Languages": "English",
        "Description": "No description available",
        "Address": "Not provided",
        "Availability": "Available",
        "Password": "password"
    }
    for col, val in defaults.items():
        df[col] = df[col].replace("", val)

    return df[expected_cols]

# ---------------- Initialize recommender ----------------
df_lawyers = transform_lawyer_db_to_csv_like(load_lawyers_from_db())
recommender = LawyerRecommender(df_lawyers)

df_clients = load_clients_from_db()
df_admin = load_admin_from_db()

# ---------- Pydantic Models ----------
class FeedbackRequest(BaseModel):
    lawyer_id: int
    client_id: int
    rating: int
    comments: Optional[str] = ""

class FeedbackResponse(BaseModel):
    success: bool
    message: str
    feedback_id: Optional[int] = None

class FeedbackStatusResponse(BaseModel):
    success: bool
    has_feedback: bool
    feedback: Optional[dict] = None

class LoginRequest(BaseModel):
    email: str
    password: str
    user_type: str

class LoginResponse(BaseModel):
    success: bool
    message: str
    user_id: Optional[int] = None
    name: Optional[str] = None
    user_type: Optional[str] = None

class RegisterRequest(BaseModel):
    email: str
    password: str
    full_name: str
    user_type: str
    phone: Optional[str] = ""
    address: Optional[str] = ""
    specialization: Optional[str] = "General"
    city: Optional[str] = ""
    experience: Optional[int] = 0
    education: Optional[str] = ""
    languages: Optional[str] = ""
    description: Optional[str] = ""
    hourly_rate: Optional[float] = 0

class RegisterResponse(BaseModel):
    success: bool
    message: str
    user_id: Optional[int] = None

class EmailCheckResponse(BaseModel):
    available: bool

class ClientProfileUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None

class CaseAnalysisRequest(BaseModel):
    description: str
    case_type: Optional[str] = ""
    lawyer_id: Optional[int] = None

class LegalResearchRequest(BaseModel):
    topic: str
    jurisdiction: str = "pakistan"

class DocumentChecklistRequest(BaseModel):
    case_type: str

class BookingStatusUpdate(BaseModel):
    booking_id: int
    status: str

class RecommendRequest(BaseModel):
    case_id: Optional[str] = None
    top_n: Optional[int] = 5
    case_title: Optional[str] = None
    case_description: Optional[str] = None
    practice_area: Optional[str] = None
    preferred_city: Optional[str] = None
    weights: Optional[List[float]] = None

# ---------- Booking Models ----------
class BookingRequest(BaseModel):
    lawyer_id: int
    client_name: str
    client_email: str
    client_phone: str
    case_details: str
    preferred_date: str
    preferred_time: int  # in minutes
    case_title: Optional[str] = None
    practice_area: Optional[str] = "General"
    case_status: Optional[str] = "Open"
    filed_date: Optional[str] = None
    closed_date: Optional[str] = None

class BookingResponse(BaseModel):
    success: bool
    message: str
    booking_id: int
    case_id: int
    invoice_id: int
    amount: float

class BookingInfo(BaseModel):
    booking_id: int
    case_id: int
    case_title: str
    client_name: str
    client_email: str
    client_phone: Optional[str] = None
    case_description: Optional[str] = None
    practice_area: Optional[str] = "General"
    booking_date: Optional[str] = None
    status: str
    lawyer_name: Optional[str] = None
    specialization: Optional[str] = None
    lawyer_email: Optional[str] = None
    lawyer_phone: Optional[str] = None
    experience_years: Optional[int] = None
    lawyer_city: Optional[str] = None
    invoice_id: Optional[int] = None
    amount: Optional[float] = None
    booking_duration_minutes: Optional[int] = None
    hourly_rate: Optional[float] = None
    preferred_date: Optional[str] = None
    preferred_time: Optional[int] = None
    issued_date: Optional[str] = None
    due_date: Optional[str] = None
    invoice_status: Optional[str] = "Pending"
    case_status: Optional[str] = "Open"
    filed_date: Optional[str] = None
    closed_date: Optional[str] = None

class ClientBookingsResponse(BaseModel):
    success: bool
    client_info: Optional[dict] = None
    bookings: List[BookingInfo]
    count: int
    error: Optional[str] = None

# ---------- Payment Models ----------
class PaymentRequest(BaseModel):
    booking_id: int
    client_id: int
    amount: float
    method: str

class PaymentResponse(BaseModel):
    success: bool
    message: str
    payment_id: Optional[int] = None
    remaining_amount: Optional[float] = None

class PaymentDetailsResponse(BaseModel):
    success: bool
    message: Optional[str] = None
    invoice_amount: Optional[float] = None
    paid_amount: Optional[float] = None
    remaining_amount: Optional[float] = None
    is_paid: Optional[bool] = None
    invoice_status: Optional[str] = None
    invoice_id: Optional[int] = None
    case_id: Optional[int] = None

# ------------------------------
# ADMIN DASHBOARD ROUTES
# ------------------------------

# --- Clients ---
@app.get("/api/admin/clients")
def get_admin_clients(search: str = Query(default="")):
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM client")
        rows = cur.fetchall()
        columns = [col[0] for col in cur.description]
        clients = [normalize_client(r, columns) for r in rows]

    if search:
        search_lower = search.lower()
        clients = [c for c in clients if search_lower in c["Name"].lower() or search_lower in c["Email"].lower()]

    return clients

@app.get("/api/admin/clients/{client_id}")
def get_admin_client(client_id: int):
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM client WHERE ClientID=:id", [client_id])
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Client not found")
        client = normalize_client(row, [col[0] for col in cur.description])

        cur.execute("SELECT CaseID, ClientID, LawyerID, Status, Title, Description, FiledDate AS StartDate, ClosedDate AS EndDate FROM casefile WHERE ClientID=:id", [client_id])
        cases_rows = cur.fetchall()
        columns = [col[0] for col in cur.description]
        client["Cases"] = [normalize_case(r, columns) for r in cases_rows]

    return client

# --- Lawyers ---
@app.get("/api/admin/lawyers")
def get_admin_lawyers(search: str = Query(default="")):
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT LawyerID, Name, Specialization, City, CasesHandled AS CasesHandled,
                   HOURLYRATE AS HourlyRate, SuccessRate, Experience, Education,
                   Languages, Description, Email, Phone, Address, Availability
            FROM lawyer
        """)
        rows = cur.fetchall()
        columns = [col[0] for col in cur.description]
        lawyers = [normalize_lawyer(r, columns) for r in rows]

    if search:
        search_lower = search.lower()
        lawyers = [
            l for l in lawyers
            if search_lower in l["Name"].lower() 
            or search_lower in l["Specialization"].lower()
            or search_lower in l["City"].lower()
        ]

    return lawyers

@app.get("/api/admin/lawyers/{lawyer_id}")
def get_admin_lawyer(lawyer_id: int):
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT LawyerID, Name, Specialization, City, CasesHandled AS CasesHandled,
                   HOURLYRATE AS HourlyRate, SuccessRate, Experience, Education,
                   Languages, Description, Email, Phone, Address, Availability
            FROM lawyer
            WHERE LawyerID=:id
        """, [lawyer_id])
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Lawyer not found")
        columns = [col[0] for col in cur.description]
        lawyer = normalize_lawyer(row, columns)

        cur.execute("""
            SELECT CaseID, ClientID, LawyerID, Status, Title, Description,
                   FiledDate AS StartDate, ClosedDate AS EndDate
            FROM casefile
            WHERE LawyerID=:id
        """, [lawyer_id])
        cases_rows = cur.fetchall()
        columns_cases = [col[0] for col in cur.description]
        lawyer["Cases"] = [normalize_case(r, columns_cases) for r in cases_rows]

        # Optional: Cases by status
        cases_by_status = {}
        for c in lawyer["Cases"]:
            status = c["Status"]
            cases_by_status[status] = cases_by_status.get(status, 0) + 1
        lawyer["TotalCases"] = len(lawyer["Cases"])
        lawyer["CasesByStatus"] = cases_by_status

    return lawyer

# --- Cases ---
@app.get("/api/admin/cases")
def get_admin_cases():
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT CaseID, ClientID, LawyerID, Status, Title, Description,
                   FiledDate AS StartDate, ClosedDate AS EndDate
            FROM casefile
        """)
        rows = cur.fetchall()
        columns = [col[0] for col in cur.description]
        cases = [normalize_case(r, columns) for r in rows]
    return cases

@app.get("/api/admin/cases/{case_id}")
def get_admin_case(case_id: int):
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT CaseID, ClientID, LawyerID, Status, Title, Description,
                   FiledDate AS StartDate, ClosedDate AS EndDate
            FROM casefile
            WHERE CaseID=:id
        """, [case_id])
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Case not found")
        case = normalize_case(row, [col[0] for col in cur.description])
    return case

# --- Invoices ---
@app.get("/api/admin/invoices")
def get_admin_invoices():
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT i.*, c.Name AS ClientName, l.Name AS LawyerName
            FROM invoice i
            JOIN casefile cf ON i.CaseID = cf.CaseID
            JOIN client c ON cf.ClientID = c.ClientID
            JOIN lawyer l ON cf.LawyerID = l.LawyerID
        """)
        rows = cur.fetchall()
        columns = [col[0] for col in cur.description]
        invoices = [normalize_invoice(r, columns) for r in rows]
    return invoices

# --- Delete client ---
@app.delete("/api/admin/clients/{client_id}")
def delete_client(client_id: int):
    with get_connection() as conn:
        cur = conn.cursor()
        # Check if lawyer exists
        cur.execute("SELECT ClientID FROM client WHERE clientID=:id", [client_id])
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Lawyer not found")
        
        # Step 1: Get all casefile IDs for this lawyer
        cur.execute("SELECT CaseID FROM casefile WHERE clientID=:id", [client_id])
        casefile_ids = [row[0] for row in cur.fetchall()]
        
        # Step 2: If there are casefiles, get invoice IDs and delete payments
        if casefile_ids:
            # Get invoice IDs from casefiles
            placeholders = ','.join([':' + str(i+1) for i in range(len(casefile_ids))])
            cur.execute(f"SELECT InvoiceID FROM invoice WHERE CaseID IN ({placeholders})", casefile_ids)
            invoice_ids = [row[0] for row in cur.fetchall()]
            
            # Step 3: Delete payments for these invoices
            if invoice_ids:
                payment_placeholders = ','.join([':' + str(i+1) for i in range(len(invoice_ids))])
                cur.execute(f"DELETE FROM payment WHERE InvoiceID IN ({payment_placeholders})", invoice_ids)
            
            # Step 4: Delete invoices for these casefiles
            cur.execute(f"DELETE FROM invoice WHERE CaseID IN ({placeholders})", casefile_ids)
        
        # Step 5: Delete other direct references
        cur.execute("DELETE FROM casefile WHERE clientID=:id", [client_id])
        cur.execute("DELETE FROM feedback WHERE clientID=:id", [client_id])
        cur.execute("DELETE FROM bookings WHERE client_email = (select email from CLIENT where clientID=:id)", [client_id])
        
        # Step 6: Finally delete the lawyer
        cur.execute("DELETE FROM client WHERE clientID=:id", [client_id])
        conn.commit()
    return {"success": True, "message": f"Client {client_id} deleted"}

# --- Delete lawyer ---
@app.delete("/api/admin/lawyers/{lawyer_id}")
def delete_lawyer(lawyer_id: int):
    with get_connection() as conn:
        cur = conn.cursor()
        
        # Check if lawyer exists
        cur.execute("SELECT LawyerID FROM lawyer WHERE LawyerID=:id", [lawyer_id])
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Lawyer not found")
        
        # Step 1: Get all casefile IDs for this lawyer
        cur.execute("SELECT CaseID FROM casefile WHERE LawyerID=:id", [lawyer_id])
        casefile_ids = [row[0] for row in cur.fetchall()]
        
        # Step 2: If there are casefiles, get invoice IDs and delete payments
        if casefile_ids:
            # Get invoice IDs from casefiles
            placeholders = ','.join([':' + str(i+1) for i in range(len(casefile_ids))])
            cur.execute(f"SELECT InvoiceID FROM invoice WHERE CaseID IN ({placeholders})", casefile_ids)
            invoice_ids = [row[0] for row in cur.fetchall()]
            
            # Step 3: Delete payments for these invoices
            if invoice_ids:
                payment_placeholders = ','.join([':' + str(i+1) for i in range(len(invoice_ids))])
                cur.execute(f"DELETE FROM payment WHERE InvoiceID IN ({payment_placeholders})", invoice_ids)
            
            # Step 4: Delete invoices for these casefiles
            cur.execute(f"DELETE FROM invoice WHERE CaseID IN ({placeholders})", casefile_ids)
        
        # Step 5: Delete other direct references
        cur.execute("DELETE FROM casefile WHERE LawyerID=:id", [lawyer_id])
        cur.execute("DELETE FROM feedback WHERE LawyerID=:id", [lawyer_id])
        cur.execute("DELETE FROM bookings WHERE Lawyer_ID=:id", [lawyer_id])
        
        # Step 6: Finally delete the lawyer
        cur.execute("DELETE FROM lawyer WHERE LawyerID=:id", [lawyer_id])
        conn.commit()
    
    return {"success": True, "message": f"Lawyer {lawyer_id} deleted"}

# --- Admin Dashboard Stats ---
@app.get("/api/admin/dashboard-stats")
def get_dashboard_stats():
    with get_connection() as conn:
        cur = conn.cursor()
        
        # Total clients
        cur.execute("SELECT COUNT(*) FROM client")
        total_clients = cur.fetchone()[0]
        
        # Total lawyers
        cur.execute("SELECT COUNT(*) FROM lawyer")
        total_lawyers = cur.fetchone()[0]
        
        # Total cases
        cur.execute("SELECT COUNT(*) FROM casefile")
        total_cases = cur.fetchone()[0]
        
        # Total revenue
        cur.execute("SELECT SUM(Amount) FROM invoice")
        total_revenue_result = cur.fetchone()[0]
        total_revenue = float(total_revenue_result) if total_revenue_result else 0
        
        return {
            "totalClients": total_clients,
            "totalLawyers": total_lawyers,
            "totalCases": total_cases,
            "totalRevenue": total_revenue
        }

# --- Admin ---
@app.get("/api/admin")
def get_admin():
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM admin")
        row = cur.fetchone()
        if not row:
            return {}
        admin = normalize_admin(row, [col[0] for col in cur.description])
    return admin

# ------------------------------
# FEEDBACK ENDPOINTS
# ------------------------------
@app.get("/api/feedback-status/{casefile_id}", response_model=FeedbackStatusResponse)
async def get_feedback_status(casefile_id: int):
    """Check if feedback already exists for a casefile"""
    conn = None
    cursor = None
    try:
        print(f"=== Checking feedback status for casefile: {casefile_id} ===")
        
        conn = get_connection()
        cursor = conn.cursor()

        # Check if feedback exists by finding any feedback for this client-lawyer combination
        # that might be related to this casefile
        cursor.execute("""
            SELECT f.FeedbackID, f.Rating, f.Comments, f.FeedbackDate,
                   l.Name as LawyerName, c.Name as ClientName
            FROM feedback f
            JOIN lawyer l ON f.LawyerID = l.LawyerID
            JOIN client c ON f.ClientID = c.ClientID
            WHERE EXISTS (
                SELECT 1 FROM casefile cf 
                WHERE cf.ClientID = f.ClientID 
                AND cf.LawyerID = f.LawyerID
                AND cf.CaseID = :1
            )
        """, (casefile_id,))
        
        result = cursor.fetchone()
        
        if result:
            feedback_data = {
                'feedback_id': result[0],
                'rating': result[1],
                'comments': result[2],
                'feedback_date': result[3].strftime('%Y-%m-%d %H:%M:%S') if result[3] else None,
                'lawyer_name': result[4],
                'client_name': result[5]
            }
            print(f"Feedback found: {feedback_data}")
            
            return FeedbackStatusResponse(
                success=True,
                has_feedback=True,
                feedback=feedback_data
            )
        else:
            print("No feedback found for this casefile")
            return FeedbackStatusResponse(
                success=True,
                has_feedback=False
            )
            
    except Exception as e:
        print(f"=== FEEDBACK STATUS ERROR ===")
        print(f"Error type: {type(e).__name__}")
        print(f"Error message: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error checking feedback status: {str(e)}")
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.post("/api/submit-feedback", response_model=FeedbackResponse)
async def submit_feedback(feedback: FeedbackRequest):
    """Submit feedback for a lawyer - only checks client-lawyer combination"""
    conn = None
    cursor = None
    try:
        print("=== Starting feedback submission ===")
        print(f"Feedback data received: {feedback.dict()}")
        print(f"Client ID: {feedback.client_id}, Lawyer ID: {feedback.lawyer_id}, Rating: {feedback.rating}")

        conn = get_connection()
        cursor = conn.cursor()

        # Check if feedback already exists for this lawyer-client combination
        cursor.execute("""
            SELECT FeedbackID FROM feedback 
            WHERE LawyerID = :1 AND ClientID = :2
        """, (feedback.lawyer_id, feedback.client_id))
        
        existing_feedback = cursor.fetchone()
        
        if existing_feedback:
            print(f"❌ Feedback already exists for lawyer {feedback.lawyer_id} and client {feedback.client_id}")
            return FeedbackResponse(
                success=False,
                message="You have already submitted feedback for this lawyer"
            )
        
        # Generate a unique FeedbackID using a more robust approach
        # First, let's find the current maximum ID safely
        cursor.execute("""
            SELECT NVL(MAX(FeedbackID), 0) FROM feedback
        """)
        max_id_result = cursor.fetchone()
        max_id = max_id_result[0] if max_id_result else 0
        
        # Use a timestamp-based approach to ensure uniqueness
        import time
        feedback_id = max_id + 1
        
        print(f"Generated feedback ID: {feedback_id}")

        # Use None for empty comments instead of empty string
        comments_value = feedback.comments if feedback.comments and feedback.comments.strip() else None

        # Create new feedback with retry logic for unique constraint
        max_retries = 3
        for attempt in range(max_retries):
            try:
                cursor.execute("""
                    INSERT INTO feedback (
                        FeedbackID, ClientID, LawyerID, Rating, Comments, FeedbackDate
                    ) VALUES (
                        :1, :2, :3, :4, :5, SYSDATE
                    )
                """, (
                    feedback_id,
                    feedback.client_id,
                    feedback.lawyer_id,
                    feedback.rating,
                    comments_value
                ))
                break  # Success, break out of retry loop
            except oracledb.IntegrityError as ie:
                if 'unique constraint' in str(ie).lower() and attempt < max_retries - 1:
                    # If it's a unique constraint violation, try with a different ID
                    print(f"⚠️ Unique constraint violation, retrying with new ID (attempt {attempt + 1})")
                    feedback_id += 1
                    continue
                else:
                    raise  # Re-raise the exception if we've exhausted retries

        # Update lawyer's average rating
        update_lawyer_rating(cursor, feedback.lawyer_id)

        conn.commit()
        print(f"✅ Feedback submitted successfully. Feedback ID: {feedback_id}")

        return FeedbackResponse(
            success=True,
            message="Feedback submitted successfully",
            feedback_id=feedback_id
        )
        
    except Exception as e:
        print(f"=== FEEDBACK SUBMISSION ERROR ===")
        print(f"Error type: {type(e).__name__}")
        print(f"Error message: {str(e)}")
        if conn:
            conn.rollback()
        return FeedbackResponse(
            success=False,
            message=f"Error submitting feedback: {str(e)}"
        )
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

def update_lawyer_rating(cursor, lawyer_id):
    """Update lawyer's average rating based on all feedback"""
    try:
        print(f"Updating rating for lawyer: {lawyer_id}")
        
        # Calculate average rating
        cursor.execute("""
            SELECT AVG(Rating) FROM feedback 
            WHERE LawyerID = :1
        """, (lawyer_id,))
        
        avg_rating_result = cursor.fetchone()
        avg_rating = avg_rating_result[0] if avg_rating_result[0] is not None else 0
        
        if avg_rating > 0:
            # Update lawyer rating
            cursor.execute("""
                UPDATE lawyer 
                SET RatingScore = :1
                WHERE LawyerID = :2
            """, (round(float(avg_rating), 2), lawyer_id))
            
            print(f"Updated lawyer {lawyer_id} rating to: {round(float(avg_rating), 2)}")
            
    except Exception as e:
        print(f"Error updating lawyer rating: {str(e)}")
        raise

# ------------------------------
# PAYMENT ENDPOINTS
# ------------------------------
@app.get("/api/payment-details-by-booking/{booking_id}", response_model=PaymentDetailsResponse)
async def get_payment_details_by_booking(booking_id: int):
    """Get payment details using booking ID (BOOKINGS -> CASEID -> INVOICE -> PAYMENT)"""
    conn = None
    cursor = None
    try:
        print(f"=== Getting payment details for booking: {booking_id} ===")
        
        conn = get_connection()
        cursor = conn.cursor()

        # Step 1: Get CASEID from BOOKINGS table using BOOKING_ID
        cursor.execute("""
            SELECT CASEID FROM BOOKINGS WHERE BOOKING_ID = :1
        """, (booking_id,))
        
        booking_result = cursor.fetchone()
        
        if not booking_result or booking_result[0] is None:
            return {
                "success": False,
                "message": "No case found for this booking"
            }
        
        case_id = booking_result[0]
        print(f"✅ Found CASEID: {case_id} for booking: {booking_id}")

        # Step 2: Get INVOICE details using CASEID
        cursor.execute("""
            SELECT INVOICEID, AMOUNT, STATUS
            FROM INVOICE 
            WHERE CASEID = :1
        """, (case_id,))
        
        invoice_result = cursor.fetchone()
        
        if not invoice_result:
            return {
                "success": False,
                "message": f"No invoice found for case {case_id}"
            }
        
        invoice_id, invoice_amount, invoice_status = invoice_result
        
        # Convert invoice_amount to float safely
        try:
            if hasattr(invoice_amount, 'read'):
                # Handle LOB data
                lob_content = invoice_amount.read()
                if lob_content is not None:
                    if isinstance(lob_content, bytes):
                        invoice_amount = float(lob_content.decode('utf-8'))
                    else:
                        invoice_amount = float(str(lob_content))
                else:
                    invoice_amount = 0.0
            else:
                # Convert to float if it's a string
                invoice_amount = float(invoice_amount)
        except (ValueError, TypeError) as e:
            print(f"⚠️ Error converting invoice amount to float: {invoice_amount}, error: {e}")
            invoice_amount = 0.0
        
        print(f"✅ Invoice found: ID={invoice_id}, Amount={invoice_amount}, Status={invoice_status}")

        # Step 3: Calculate total paid amount from PAYMENT table
        cursor.execute("""
            SELECT COALESCE(SUM(AMOUNT), 0) 
            FROM PAYMENT 
            WHERE INVOICEID = :1
        """, (invoice_id,))
        
        paid_amount_result = cursor.fetchone()
        paid_amount = paid_amount_result[0] if paid_amount_result else 0
        
        # Convert paid_amount to float safely
        try:
            if hasattr(paid_amount, 'read'):
                # Handle LOB data
                lob_content = paid_amount.read()
                if lob_content is not None:
                    if isinstance(lob_content, bytes):
                        paid_amount = float(lob_content.decode('utf-8'))
                    else:
                        paid_amount = float(str(lob_content))
                else:
                    paid_amount = 0.0
            else:
                paid_amount = float(paid_amount)
        except (ValueError, TypeError) as e:
            print(f"⚠️ Error converting paid amount to float: {paid_amount}, error: {e}")
            paid_amount = 0.0
        
        remaining_amount = max(0, float(invoice_amount) - float(paid_amount))
        is_paid = remaining_amount <= 0

        print(f"💰 Payment summary - Paid: {paid_amount}, Remaining: {remaining_amount}, Is Paid: {is_paid}")

        return {
            "success": True,
            "message": "Payment details retrieved successfully",
            "invoice_amount": float(invoice_amount),
            "paid_amount": float(paid_amount),
            "remaining_amount": float(remaining_amount),
            "is_paid": is_paid,
            "invoice_status": invoice_status,
            "invoice_id": invoice_id,
            "case_id": case_id
        }
            
    except Exception as e:
        print(f"=== PAYMENT DETAILS ERROR ===")
        print(f"Error type: {type(e).__name__}")
        print(f"Error message: {str(e)}")
        return {
            "success": False,
            "message": f"Error getting payment details: {str(e)}"
        }
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.post("/api/process-payment-by-booking", response_model=PaymentResponse)
async def process_payment_by_booking(payment: PaymentRequest):
    """Process a payment using booking ID (BOOKINGS -> CASEID -> INVOICE -> PAYMENT)"""
    conn = None
    cursor = None
    try:
        print("=== Starting payment processing ===")
        print(f"Payment data: {payment.dict()}")

        conn = get_connection()
        cursor = conn.cursor()

        # Step 1: Get CASEID from BOOKINGS table using BOOKING_ID
        cursor.execute("""
            SELECT CASEID FROM BOOKINGS WHERE BOOKING_ID = :1
        """, (payment.booking_id,))
        
        booking_result = cursor.fetchone()
        
        if not booking_result or booking_result[0] is None:
            return PaymentResponse(
                success=False,
                message="No case found for this booking"
            )
        
        case_id = booking_result[0]
        print(f"✅ Found CASEID: {case_id} for booking: {payment.booking_id}")

        # Step 2: Get INVOICE details using CASEID
        cursor.execute("""
            SELECT INVOICEID, AMOUNT, STATUS
            FROM INVOICE 
            WHERE CASEID = :1
        """, (case_id,))
        
        invoice_result = cursor.fetchone()
        
        if not invoice_result:
            return PaymentResponse(
                success=False,
                message="No invoice found for this case"
            )
        
        invoice_id, invoice_amount, invoice_status = invoice_result
        
        # Convert invoice_amount to float safely
        try:
            if hasattr(invoice_amount, 'read'):
                # Handle LOB data
                lob_content = invoice_amount.read()
                if lob_content is not None:
                    if isinstance(lob_content, bytes):
                        invoice_amount = float(lob_content.decode('utf-8'))
                    else:
                        invoice_amount = float(str(lob_content))
                else:
                    invoice_amount = 0.0
            else:
                # Convert to float if it's a string
                invoice_amount = float(invoice_amount)
        except (ValueError, TypeError) as e:
            print(f"⚠️ Error converting invoice amount to float: {invoice_amount}, error: {e}")
            invoice_amount = 0.0
        
        print(f"✅ Invoice found: ID={invoice_id}, Amount={invoice_amount} (type: {type(invoice_amount)})")

        # Step 3: Calculate current paid amount and remaining
        cursor.execute("""
            SELECT COALESCE(SUM(AMOUNT), 0) 
            FROM PAYMENT 
            WHERE INVOICEID = :1
        """, (invoice_id,))
        
        paid_amount_result = cursor.fetchone()
        paid_amount = paid_amount_result[0] if paid_amount_result else 0
        
        # Convert paid_amount to float safely
        try:
            if hasattr(paid_amount, 'read'):
                # Handle LOB data
                lob_content = paid_amount.read()
                if lob_content is not None:
                    if isinstance(lob_content, bytes):
                        paid_amount = float(lob_content.decode('utf-8'))
                    else:
                        paid_amount = float(str(lob_content))
                else:
                    paid_amount = 0.0
            else:
                paid_amount = float(paid_amount)
        except (ValueError, TypeError) as e:
            print(f"⚠️ Error converting paid amount to float: {paid_amount}, error: {e}")
            paid_amount = 0.0
        
        remaining_amount = float(invoice_amount) - float(paid_amount)
        
        print(f"💰 Current payment status - Paid: {paid_amount}, Remaining: {remaining_amount}")

        # Validate payment amount
        if payment.amount <= 0:
            return PaymentResponse(
                success=False,
                message="Payment amount must be greater than 0"
            )
        
        if payment.amount > remaining_amount:
            return PaymentResponse(
                success=False,
                message=f"Payment amount cannot exceed remaining amount of {remaining_amount:.2f}"
            )

        # Step 4: Generate PaymentID and insert payment
        cursor.execute("SELECT NVL(MAX(PAYMENTID), 0) + 1 FROM PAYMENT")
        payment_id = cursor.fetchone()[0]

        # Insert payment record
        cursor.execute("""
            INSERT INTO PAYMENT (
                PAYMENTID, INVOICEID, CLIENTID, AMOUNT, METHOD, PAYMENTDATE
            ) VALUES (
                :1, :2, :3, :4, :5, SYSDATE
            )
        """, (
            payment_id,
            invoice_id,
            payment.client_id,
            payment.amount,
            payment.method
        ))

        # Step 5: Recalculate remaining amount after this payment
        new_paid_amount = paid_amount + payment.amount
        new_remaining_amount = invoice_amount - new_paid_amount
        
        print(f"💰 After payment - New paid: {new_paid_amount}, New remaining: {new_remaining_amount}")

        # Update invoice status if fully paid
        if new_remaining_amount <= 0:
            cursor.execute("""
                UPDATE INVOICE 
                SET STATUS = 'Paid' 
                WHERE INVOICEID = :1
            """, (invoice_id,))
            print(f"✅ Invoice {invoice_id} marked as Paid")

        conn.commit()
        print(f"✅ Payment processed successfully. Payment ID: {payment_id}")

        return PaymentResponse(
            success=True,
            message="Payment processed successfully",
            payment_id=payment_id,
            remaining_amount=float(new_remaining_amount)
        )
        
    except Exception as e:
        print(f"=== PAYMENT PROCESSING ERROR ===")
        print(f"Error type: {type(e).__name__}")
        print(f"Error message: {str(e)}")
        if conn:
            conn.rollback()
        return PaymentResponse(
            success=False,
            message=f"Error processing payment: {str(e)}"
        )
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ---------- GET PAYMENT STATUS BY BOOKING ID ----------
@app.get("/api/payment-status-by-booking/{booking_id}")
async def get_payment_status_by_booking(booking_id: int):
    """Get payment status using booking ID"""
    try:
        # Reuse the payment details endpoint
        payment_details = await get_payment_details_by_booking(booking_id)
        
        if payment_details.get("success"):
            return {
                "success": True,
                "is_paid": payment_details["is_paid"],
                "paid_amount": payment_details["paid_amount"],
                "remaining_amount": payment_details["remaining_amount"],
                "invoice_status": payment_details["invoice_status"],
                "case_id": payment_details.get("case_id")
            }
        else:
            return {
                "success": False,
                "message": payment_details.get("message", "Failed to get payment status")
            }
            
    except Exception as e:
        print(f"Error getting payment status: {str(e)}")
        return {
            "success": False,
            "message": f"Error getting payment status: {str(e)}"
        }

# ---------- DEBUG BOOKING DATA ----------
@app.get("/api/debug-booking/{booking_id}")
async def debug_booking(booking_id: int):
    """Debug endpoint to check booking details with LOB handling"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        # Check if booking exists and get all columns
        cursor.execute("""
            SELECT * FROM BOOKINGS WHERE booking_id = :1
        """, (booking_id,))
        
        booking_result = cursor.fetchone()
        
        if not booking_result:
            return {
                "success": False,
                "message": f"Booking {booking_id} not found"
            }
        
        # Get column names
        columns = [col[0] for col in cursor.description]
        booking_data = {}
        
        # Process each column, handling LOB data
        for i, col_name in enumerate(columns):
            value = booking_result[i]
            
            # Handle LOB data (CLOB/BLOB)
            if hasattr(value, 'read'):
                try:
                    # Read the LOB data
                    lob_content = value.read()
                    if lob_content is not None:
                        # Convert to string if it's bytes
                        if isinstance(lob_content, bytes):
                            booking_data[col_name] = lob_content.decode('utf-8')
                        else:
                            booking_data[col_name] = str(lob_content)
                    else:
                        booking_data[col_name] = None
                except Exception as lob_error:
                    print(f"⚠️ Error reading LOB data for {col_name}: {lob_error}")
                    booking_data[col_name] = f"LOB Error: {lob_error}"
            else:
                booking_data[col_name] = value
        
        return {
            "success": True,
            "booking_data": booking_data,
            "has_caseid": 'caseid' in booking_data and booking_data['caseid'] is not None,
            "caseid_value": booking_data.get('caseid')
        }
            
    except Exception as e:
        return {
            "success": False,
            "message": f"Error: {str(e)}"
        }
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ------------------------------
# MAIN APPLICATION ROUTES
# ------------------------------

# ---------- Health Check ----------
@app.get("/")
async def root():
    return {"message": "LegalMatch AI API is running"}

@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "lawyers_loaded": len(df_lawyers),
        "clients_loaded": len(df_clients),
        "admin_loaded": len(df_admin)
    }

# ---------- Registration Endpoint ----------
@app.post("/api/register", response_model=RegisterResponse)
async def register(req: RegisterRequest):
    try:
        # Validate required fields
        if not req.email or not req.password or not req.full_name or not req.user_type:
            return RegisterResponse(
                success=False, 
                message="Missing required fields: email, password, full_name, or user_type"
            )
        
        # Validate user type
        if req.user_type not in ['client', 'lawyer']:
            return RegisterResponse(
                success=False, 
                message="Invalid user type. Must be 'client' or 'lawyer'"
            )
        
        # Prepare user data
        user_data = {
            'email': req.email,
            'password': req.password,
            'full_name': req.full_name,
            'phone': req.phone,
            'address': req.address
        }
        
        # Add lawyer-specific fields if user is a lawyer
        if req.user_type == 'lawyer':
            user_data.update({
                'specialization': req.specialization,
                'city': req.city,
                'experience': req.experience,
                'education': req.education,
                'languages': req.languages,
                'description': req.description,
                'hourly_rate': req.hourly_rate
            })
        
        # Register user
        result = register_user(
            user_type=req.user_type,
            user_data=user_data
        )
        
        return RegisterResponse(
            success=result.get("success", False),
            message=result.get("message", "Registration failed"),
            user_id=result.get("user_id")
        )
        
    except Exception as e:
        print(f"Registration error: {e}")
        raise HTTPException(status_code=500, detail="Registration failed")

# ---------- Login Endpoint ----------
@app.post("/api/login", response_model=LoginResponse)
async def login(req: LoginRequest):
    try:
        # Validate user type
        if req.user_type not in ['client', 'lawyer']:
            return LoginResponse(
                success=False, 
                message="Invalid user type. Must be 'client' or 'lawyer'"
            )
        
        # Authenticate user using the data.py function
        result = authenticate_user(
            username=req.email,
            password=req.password,
            user_type=req.user_type
        )
        
        if result.get("success"):
            user = result.get("user", {})
            return LoginResponse(
                success=True,
                message="Login successful",
                user_id=user.get("id"),
                name=user.get("name"),
                user_type=req.user_type
            )
        else:
            return LoginResponse(
                success=False,
                message=result.get("message", "Invalid credentials")
            )

    except Exception as e:
        print(f"Login error: {e}")
        raise HTTPException(status_code=500, detail="Login failed")

# ---------- Email Availability Check ----------
@app.get("/api/check-email/{email}", response_model=EmailCheckResponse)
async def check_email(email: str):
    try:
        available = check_email_availability(email)
        return EmailCheckResponse(available=available)
    except Exception as e:
        print(f"Error checking email: {e}")
        return EmailCheckResponse(available=False)

# ---------- GET LAWYERS ----------
@app.get("/api/lawyers")
async def get_lawyers():
    df = transform_lawyer_db_to_csv_like(load_lawyers_from_db())
    return df.to_dict(orient="records")

# ---------- GET LAWYER BY ID ----------
@app.get("/api/lawyers/{lawyer_id}")
def get_lawyer(lawyer_id: int):
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT LawyerID, Name, Specialization, City, CasesHandled AS CasesHandled,
                   HOURLYRATE AS HourlyRate, SuccessRate, Experience, Education,
                   Languages, Description, Email, Phone, Address, Availability
            FROM lawyer
            WHERE LawyerID=:id
        """, [lawyer_id])
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Lawyer not found")
        columns = [col[0] for col in cur.description]
        lawyer = normalize_lawyer(row, columns)
    return lawyer

@app.post("/api/book-appointment", response_model=BookingResponse)
async def book_appointment(booking: BookingRequest):
    conn = None
    cursor = None
    try:
        print("=== Starting booking process ===")
        print(f"Booking data: {booking.dict()}")

        conn = get_connection()
        cursor = conn.cursor()

        # -------------------------
        # Validate lawyer exists
        # -------------------------
        cursor.execute("""
            SELECT HOURLYRATE, NAME, SPECIALIZATION, EMAIL, PHONE, EXPERIENCE, CITY 
            FROM LAWYER WHERE LAWYERID = :1
        """, (booking.lawyer_id,))
        lawyer_result = cursor.fetchone()
        if not lawyer_result:
            raise HTTPException(status_code=404, detail=f"Lawyer with ID {booking.lawyer_id} not found")

        lawyer_hourly_rate, lawyer_name, specialization, lawyer_email, lawyer_phone, experience_years, lawyer_city = lawyer_result

        # -------------------------
        # Check/create client
        # -------------------------
        cursor.execute("SELECT CLIENTID FROM CLIENT WHERE EMAIL = :1", (booking.client_email,))
        client_result = cursor.fetchone()

        if client_result:
            client_id = client_result[0]
        else:
            cursor.execute("SELECT COALESCE(MAX(CLIENTID), 0) + 1 FROM CLIENT")
            client_id = cursor.fetchone()[0]

            cursor.execute("""
                INSERT INTO CLIENT (CLIENTID, NAME, EMAIL, PHONE)
                VALUES (:1, :2, :3, :4)
            """, (client_id, booking.client_name, booking.client_email, booking.client_phone))

        # -------------------------
        # Create CASEFILE first
        # -------------------------
        cursor.execute("SELECT COALESCE(MAX(CASEID), 0) FROM CASEFILE")
        new_case_id = cursor.fetchone()[0] + 1

        case_title = booking.case_title if booking.case_title else f"Case {new_case_id} - General"
        filed_date = booking.filed_date if booking.filed_date else datetime.now().strftime('%Y-%m-%d')
        closed_date = booking.closed_date if booking.closed_date else (datetime.strptime(filed_date, '%Y-%m-%d') + timedelta(days=90)).strftime('%Y-%m-%d')
        case_status = booking.case_status if booking.case_status else "Open"

        cursor.execute("""
            INSERT INTO CASEFILE (
                CASEID, TITLE, DESCRIPTION, STATUS, FILEDDATE, CLOSEDDATE, CLIENTID, LAWYERID
            ) VALUES (
                :1, :2, :3, :4, TO_DATE(:5, 'YYYY-MM-DD'), TO_DATE(:6, 'YYYY-MM-DD'), :7, :8
            )
        """, (
            new_case_id,
            case_title,
            booking.case_details,
            case_status,
            filed_date,
            closed_date,
            client_id,
            booking.lawyer_id
        ))

        # -------------------------
        # Insert into BOOKINGS - CORRECTED
        # -------------------------
        booking_hours = booking.preferred_time / 60.0
        amount = round(lawyer_hourly_rate * booking_hours, 2)

        # Now with correct number of parameters (8 values for 8 placeholders)
        cursor.execute("""
            INSERT INTO BOOKINGS (
                BOOKING_ID, LAWYER_ID, CLIENT_NAME, CLIENT_EMAIL, CLIENT_PHONE, 
                CASE_DETAILS, PREFERRED_DATE, PREFERRED_TIME, STATUS, CREATED_AT, CASEID
            )
            VALUES (
                BOOKINGS_SEQ.NEXTVAL, :1, :2, :3, :4, :5, TO_DATE(:6,'YYYY-MM-DD'), :7, 'Pending', SYSDATE, :8
            )
        """, (
            booking.lawyer_id,           # :1
            booking.client_name,         # :2
            booking.client_email,        # :3
            booking.client_phone,        # :4
            booking.case_details,        # :5
            booking.preferred_date,      # :6
            booking.preferred_time,      # :7
            new_case_id                  # :8
        ))

        cursor.execute("SELECT BOOKINGS_SEQ.CURRVAL FROM DUAL")
        booking_id = cursor.fetchone()[0]

        # -------------------------
        # Create INVOICE
        # -------------------------
        cursor.execute("SELECT COALESCE(MAX(INVOICEID), 0) FROM INVOICE")
        new_invoice_id = cursor.fetchone()[0] + 1

        due_date = datetime.now() + timedelta(days=180)

        cursor.execute("""
            INSERT INTO INVOICE (
                INVOICEID, CASEID, AMOUNT, ISSUEDATE, DUEDATE, STATUS
            )
            VALUES (
                :1, :2, :3, TO_DATE(:4, 'YYYY-MM-DD'), TO_DATE(:5, 'YYYY-MM-DD'), 'Pending'
            )
        """, (
            new_invoice_id,
            new_case_id,
            amount,
            datetime.now().strftime('%Y-%m-%d'),
            due_date.strftime('%Y-%m-%d')
        ))

        conn.commit()

        return BookingResponse(
            success=True,
            message="Booking request sent successfully! Case file and invoice created.",
            booking_id=booking_id,
            case_id=new_case_id,
            invoice_id=new_invoice_id,
            amount=amount
        )

    except HTTPException:
        if conn:
            conn.rollback()
        raise
    except Exception as e:
        if conn:
            conn.rollback()
        raise HTTPException(status_code=500, detail=f"Booking failed: {str(e)}")
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
# ---------- GET LAWYER PROFILE BY ID ----------
@app.get("/api/lawyer-profile/{lawyer_id}")
async def get_lawyer_profile(lawyer_id: int):
    """Get lawyer profile by ID - used by frontend lawyer profile page"""
    conn = None
    cursor = None
    try:
        print(f"=== Fetching lawyer profile for ID: {lawyer_id} ===")
        
        conn = get_connection()
        cursor = conn.cursor()

        # Query to get lawyer details
        cursor.execute("""
            SELECT 
                LAWYERID, NAME, SPECIALIZATION, CITY, CASESHANDLED,
                HOURLYRATE, SUCCESSRATE, EXPERIENCE, EDUCATION,
                LANGUAGES, DESCRIPTION, EMAIL, PHONE, ADDRESS, 
                AVAILABILITY, RATINGSCORE
            FROM LAWYER 
            WHERE LAWYERID = :1
        """, (lawyer_id,))
        
        result = cursor.fetchone()
        
        if not result:
            raise HTTPException(status_code=404, detail=f"Lawyer with ID {lawyer_id} not found")
        
        # Get column names from cursor description
        column_names = [desc[0] for desc in cursor.description]
        
        # Create dictionary with proper field names
        lawyer_profile = {}
        for i, col_name in enumerate(column_names):
            value = result[i]
            # Convert to frontend-friendly field names
            key_mapping = {
                'LAWYERID': 'id',
                'NAME': 'Name', 
                'SPECIALIZATION': 'Specialization',
                'CITY': 'City',
                'CASESHANDLED': 'CasesHandled',
                'HOURLYRATE': 'HourlyRate',
                'SUCCESSRATE': 'SuccessRate',
                'EXPERIENCE': 'Experience',
                'EDUCATION': 'Education',
                'LANGUAGES': 'Languages',
                'DESCRIPTION': 'Description',
                'EMAIL': 'Email',
                'PHONE': 'Phone',
                'ADDRESS': 'Address',
                'AVAILABILITY': 'Availability',
                'RATINGSCORE': 'RatingScore'
            }
            
            frontend_key = key_mapping.get(col_name, col_name)
            lawyer_profile[frontend_key] = handle_lob_value(value)
        
        # Ensure numeric fields are properly formatted
        numeric_fields = ['CasesHandled', 'HourlyRate', 'RatingScore']
        for field in numeric_fields:
            if field in lawyer_profile:
                try:
                    lawyer_profile[field] = float(lawyer_profile[field]) if lawyer_profile[field] else 0
                except (ValueError, TypeError):
                    lawyer_profile[field] = 0
        
        return lawyer_profile

    except HTTPException:
        raise
    except Exception as e:
        print(f"=== LAWYER PROFILE ERROR ===")
        print(f"Error type: {type(e).__name__}")
        print(f"Error message: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch lawyer profile: {str(e)}")
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ---------- GET CLIENT BOOKINGS (FIXED - WITH LAWYER_ID) ----------
@app.get("/api/client-bookings-by-id/{client_id}")
async def get_client_bookings_by_id(client_id: int):
    conn = None
    cursor = None
    try:
        print("=== Starting client bookings fetch ===")
        print(f"Client ID: {client_id}")

        conn = get_connection()
        cursor = conn.cursor()

        # First, verify the client exists and get their email
        cursor.execute("SELECT CLIENTID, NAME, EMAIL FROM CLIENT WHERE CLIENTID = :1", (client_id,))
        client_result = cursor.fetchone()
        
        if not client_result:
            raise HTTPException(status_code=404, detail=f"Client with ID {client_id} not found")

        # Extract client data
        client_columns = [col[0].lower() for col in cursor.description]
        client_info = dict(zip(client_columns, client_result))
        client_email = client_info['email']
        
        print(f"✅ Client found: {client_info['name']} ({client_email})")

        # Get all booking details - MAKE SURE lawyer_id IS INCLUDED
        cursor.execute("""
            SELECT 
                b.BOOKING_ID,
                b.CLIENT_NAME,
                b.CLIENT_EMAIL,
                b.CLIENT_PHONE,
                b.CASE_DETAILS as case_description,
                'General' as practice_area,
                b.PREFERRED_DATE as booking_date,
                b.STATUS,
                l.NAME as lawyer_name,
                l.SPECIALIZATION,
                l.EMAIL as lawyer_email,
                l.PHONE as lawyer_phone,
                l.EXPERIENCE as experience_years,
                l.CITY as lawyer_city,
                l.LAWYERID as lawyer_id  -- ⚠️ THIS IS CRITICAL
            FROM BOOKINGS b
            LEFT JOIN LAWYER l ON b.LAWYER_ID = l.LAWYERID
            WHERE b.CLIENT_EMAIL = :1
            ORDER BY b.PREFERRED_DATE DESC
        """, (client_email,))
        
        columns = [col[0].lower() for col in cursor.description]
        results = cursor.fetchall()
        
        bookings = []
        for row in results:
            booking_dict = dict(zip(columns, row))
            
            # Handle LOB data for case_description
            case_description = booking_dict.get('case_description')
            if hasattr(case_description, 'read'):
                try:
                    lob_content = case_description.read()
                    if lob_content is not None:
                        if isinstance(lob_content, bytes):
                            case_description = lob_content.decode('utf-8')
                        else:
                            case_description = str(lob_content)
                    else:
                        case_description = ''
                except Exception as lob_error:
                    print(f"⚠️ Error reading LOB data: {lob_error}")
                    case_description = ''
            
            # Create case_title from case_description
            if case_description:
                if len(case_description) > 30:
                    case_title = case_description[:30] + '...'
                else:
                    case_title = case_description
            else:
                case_title = 'Legal Consultation'
            
            # Build the final booking object - MAKE SURE lawyer_id IS INCLUDED
            final_booking = {
                'booking_id': booking_dict.get('booking_id'),
                'client_name': booking_dict.get('client_name', ''),
                'client_email': booking_dict.get('client_email', ''),
                'client_phone': booking_dict.get('client_phone', ''),
                'case_description': case_description,
                'practice_area': booking_dict.get('practice_area', 'General'),
                'booking_date': booking_dict.get('booking_date'),
                'status': booking_dict.get('status', 'Pending'),
                'lawyer_name': booking_dict.get('lawyer_name', 'Not Assigned'),
                'specialization': booking_dict.get('specialization', 'General'),
                'lawyer_email': booking_dict.get('lawyer_email', ''),
                'lawyer_phone': booking_dict.get('lawyer_phone', ''),
                'experience_years': booking_dict.get('experience_years', 0),
                'lawyer_city': booking_dict.get('lawyer_city', ''),
                'case_title': case_title,
                'lawyer_id': booking_dict.get('lawyer_id')  # ⚠️ THIS MUST BE INCLUDED
            }
            
            bookings.append(final_booking)
        
        print(f"✅ Found {len(bookings)} bookings for client {client_id}")

        return {
            "success": True,
            "client_info": client_info,
            "bookings": bookings,
            "count": len(bookings)
        }

    except HTTPException:
        raise
    except Exception as e:
        print("=== CLIENT BOOKINGS ERROR ===")
        print(f"Error type: {type(e).__name__}")
        print(f"Error message: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch bookings: {str(e)}")
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ---------- GET LAWYER ID BY EMAIL ----------
@app.get("/api/get-lawyer-id-by-email/{lawyer_email}")
async def get_lawyer_id_by_email(lawyer_email: str):
    """Get lawyer ID from lawyer email"""
    conn = None
    cursor = None
    try:
        print(f"=== Getting lawyer ID for email: {lawyer_email} ===")
        
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT LAWYERID FROM LAWYER 
            WHERE EMAIL = :1
        """, (lawyer_email,))
        
        result = cursor.fetchone()
        
        if result:
            lawyer_id = result[0]
            print(f"✅ Found lawyer ID: {lawyer_id} for email: {lawyer_email}")
            return {
                "success": True,
                "lawyer_id": lawyer_id,
                "lawyer_email": lawyer_email
            }
        else:
            print(f"❌ No lawyer found with email: {lawyer_email}")
            return {
                "success": False,
                "message": f"No lawyer found with email: {lawyer_email}"
            }
            
    except Exception as e:
        print(f"=== LAWYER ID LOOKUP ERROR ===")
        print(f"Error type: {type(e).__name__}")
        print(f"Error message: {str(e)}")
        return {
            "success": False,
            "message": f"Error looking up lawyer: {str(e)}"
        }
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ---------- GET LAWYER BOOKINGS ----------
@app.get("/api/lawyer-bookings/{lawyer_id}")
async def get_lawyer_bookings(lawyer_id: str):
    conn = None
    cursor = None
    try:
        print(f"=== Fetching bookings for lawyer ID: {lawyer_id} ===")
        
        # Validate lawyer_id
        if not lawyer_id or not lawyer_id.isdigit():
            raise HTTPException(status_code=400, detail="Invalid lawyer ID")
        
        conn = get_connection()
        cursor = conn.cursor()
        
        # First, verify the lawyer exists
        cursor.execute("SELECT COUNT(*) FROM LAWYER WHERE LAWYERID = :1", (int(lawyer_id),))
        lawyer_exists = cursor.fetchone()[0]
        
        if lawyer_exists == 0:
            raise HTTPException(status_code=404, detail="Lawyer not found")
        
        print(f"Lawyer {lawyer_id} exists, fetching bookings...")
        
        # Fetch bookings for this lawyer
        cursor.execute("""
            SELECT BOOKING_ID, LAWYER_ID, CLIENT_NAME, CLIENT_EMAIL, CLIENT_PHONE, 
                   CASE_DETAILS, PREFERRED_DATE, PREFERRED_TIME, STATUS, CREATED_AT
            FROM BOOKINGS 
            WHERE LAWYER_ID = :1 
            ORDER BY CREATED_AT DESC
        """, (int(lawyer_id),))
        
        columns = [col[0] for col in cursor.description]
        bookings = []
        
        for row in cursor.fetchall():
            # Convert to lowercase keys for consistency with frontend
            booking_dict = {}
            for i, col in enumerate(columns):
                key = col.lower()  # Convert to lowercase for frontend
                value = row[i]
                # Handle LOB objects and convert dates to strings
                value = handle_lob_value(value)
                if key in ['preferred_date', 'created_at'] and value:
                    if isinstance(value, datetime):
                        value = value.strftime('%Y-%m-%d')
                    else:
                        value = str(value)
                booking_dict[key] = value
            bookings.append(booking_dict)
        
        print(f"Found {len(bookings)} bookings for lawyer {lawyer_id}")
        
        return bookings
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching bookings for lawyer {lawyer_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch bookings: {str(e)}")
    finally:
        # Always close connections
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ---------- UPDATE BOOKING STATUS ----------
@app.post("/api/update-booking-status")
async def update_booking_status(update: BookingStatusUpdate):
    try:
        conn = get_connection()
        cursor = conn.cursor()
        
        cursor.execute("""
            UPDATE BOOKINGS 
            SET STATUS = :1
            WHERE BOOKING_ID = :2
        """, (update.status, update.booking_id))
        
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Booking not found")
        
        conn.commit()
        cursor.close()
        conn.close()
        
        return {
            "success": True,
            "message": f"Booking {update.status} successfully"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error updating booking status: {e}")
        raise HTTPException(status_code=500, detail="Failed to update booking status")

# ---------- Client Profile Endpoints ----------
@app.get("/api/client-profile/{client_id}")
async def get_client_profile(client_id: int):
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT CLIENTID, NAME, EMAIL, PHONE, ADDRESS
            FROM CLIENT
            WHERE CLIENTID = :id
        """, {"id": client_id})

        row = cursor.fetchone()
        
        if not row:
            raise HTTPException(status_code=404, detail="Client not found")

        profile_data = {
            "clientid": row[0],
            "name": handle_lob_value(row[1]),
            "email": handle_lob_value(row[2]),
            "phone": handle_lob_value(row[3]),
            "address": handle_lob_value(row[4])
        }

        return profile_data

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching client profile: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch profile")
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.put("/api/update-client-profile/{client_id}")
async def update_client_profile(client_id: int, profile_update: ClientProfileUpdate):
    conn = None
    cursor = None
    try:
        print(f"🔄 Updating profile for client ID: {client_id}")
        print(f"📊 Update data: {profile_update.dict(exclude_unset=True)}")
        
        conn = get_connection()
        cursor = conn.cursor()
        
        # First, check if client exists
        cursor.execute("SELECT COUNT(*) FROM CLIENT WHERE CLIENTID = :client_id", {"client_id": client_id})
        client_exists = cursor.fetchone()[0]
        
        if client_exists == 0:
            return {
                "success": False,
                "message": f"Client with ID {client_id} not found"
            }
        
        # Build dynamic UPDATE query based on provided fields
        update_fields = []
        update_values = {}
        
        if profile_update.name is not None:
            update_fields.append("NAME = :name")
            update_values['name'] = profile_update.name
        if profile_update.email is not None:
            update_fields.append("EMAIL = :email")
            update_values['email'] = profile_update.email
        if profile_update.phone is not None:
            update_fields.append("PHONE = :phone")
            update_values['phone'] = profile_update.phone
        if profile_update.address is not None:
            update_fields.append("ADDRESS = :address")
            update_values['address'] = profile_update.address
        
        if not update_fields:
            return {
                "success": False,
                "message": "No fields to update"
            }
        
        # Add client_id to values
        update_values['client_id'] = client_id
        
        # Build the final query
        update_query = f"""
            UPDATE CLIENT 
            SET {', '.join(update_fields)}
            WHERE CLIENTID = :client_id
        """
        
        print(f"🔧 Executing query: {update_query}")
        print(f"📝 With values: {update_values}")
        
        # Execute the update
        cursor.execute(update_query, update_values)
        
        conn.commit()
        
        print(f"✅ Successfully updated profile for client {client_id}")
        
        return {
            "success": True,
            "message": "Profile updated successfully",
            "updated_fields": len(update_fields)
        }
        
    except Exception as e:
        print(f"❌ Error updating client profile: {str(e)}")
        import traceback
        print(f"🔍 Full traceback: {traceback.format_exc()}")
        
        if conn:
            conn.rollback()
        return {
            "success": False,
            "message": f"Database error: {str(e)}"
        }
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
#---------------PAYMENT AND FEEDBACK------------------------
@app.get("/api/lawyer-feedback/{lawyer_id}")
async def get_feedback_by_lawyer(lawyer_id: int):
    """Get all feedback for a specific lawyer - FIXED VERSION"""
    conn = None
    cursor = None
    try:
        print(f"=== Fetching REAL feedback for lawyer ID: {lawyer_id} ===")
        
        conn = get_connection()
        cursor = conn.cursor()

        # FIXED QUERY - Using only existing columns
        cursor.execute("""
            SELECT 
                f.FeedbackID as feedback_id,
                f.ClientID,
                f.LawyerID,
                f.Rating as rating,
                f.Comments as comments,
                f.FeedbackDate as created_at,
                c.Name as client_name,
                c.Email as client_email
            FROM feedback f
            LEFT JOIN client c ON f.ClientID = c.ClientID
            WHERE f.LawyerID = :lawyer_id
            ORDER BY f.FeedbackDate DESC
        """, lawyer_id=lawyer_id)
        
        feedback_list = []
        
        for row in cursor.fetchall():
            feedback_data = {
                "feedback_id": row[0],
                "client_id": row[1],
                "lawyer_id": row[2],
                "rating": row[3],
                "comments": handle_lob_value(row[4]),
                "created_at": row[5],
                "client_name": handle_lob_value(row[6]) if row[6] else "Unknown Client",
                "client_email": handle_lob_value(row[7]) if row[7] else "No Email"
            }
            feedback_list.append(feedback_data)

        print(f"Found {len(feedback_list)} feedback entries for lawyer {lawyer_id}")
        
        return feedback_list
            
    except Exception as e:
        print(f"Error getting lawyer feedback: {str(e)}")
        return []
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.get("/api/lawyer-payments/{lawyer_id}")
async def get_payments_by_lawyer(lawyer_id: int):
    """Get all payments for cases handled by a specific lawyer - FIXED VERSION"""
    conn = None
    cursor = None
    try:
        print(f"=== Fetching REAL payments for lawyer ID: {lawyer_id} ===")
        
        conn = get_connection()
        cursor = conn.cursor()

        # FIXED QUERY - Removed non-existent columns
        cursor.execute("""
            SELECT 
                p.PAYMENTID as payment_id,
                p.AMOUNT as amount,
                p.METHOD as payment_method,
                p.PAYMENTDATE as payment_date,
                p.CLIENTID as client_id,
                c.Name as client_name,
                c.Email as client_email,
                i.INVOICEID as invoice_id,
                i.STATUS as status
            FROM PAYMENT p
            JOIN INVOICE i ON p.INVOICEID = i.INVOICEID
            JOIN CASEfile cf ON i.CASEID = cf.CASEID
            JOIN client c ON p.CLIENTID = c.CLIENTID
            WHERE cf.LAWYERID = :lawyer_id
            ORDER BY p.PAYMENTDATE DESC
        """, lawyer_id=lawyer_id)
        
        payments_list = []
        
        for row in cursor.fetchall():
            payment_data = {
                "payment_id": row[0],
                "amount": float(row[1]) if row[1] else 0,
                "payment_method": row[2],
                "payment_date": row[3],
                "client_id": row[4],
                "client_name": handle_lob_value(row[5]),
                "client_email": handle_lob_value(row[6]),
                "invoice_id": row[7],
                "status": row[8]
            }
            payments_list.append(payment_data)

        print(f"Found {len(payments_list)} payments for lawyer {lawyer_id}")
        
        return payments_list
            
    except Exception as e:
        print(f"Error getting lawyer payments: {str(e)}")
        return []
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ------------------------------
# SIMPLE TEST ENDPOINTS (as backup)
# ------------------------------
@app.get("/api/simple-feedback/{lawyer_id}")
async def get_simple_feedback(lawyer_id: int):
    """Simple feedback endpoint without joins"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT FeedbackID, ClientID, Rating, Comments, FeedbackDate
            FROM feedback 
            WHERE LawyerID = :lawyer_id
            ORDER BY FeedbackDate DESC
        """, lawyer_id=lawyer_id)
        
        results = []
        for row in cursor.fetchall():
            results.append({
                "id": row[0],
                "client_id": row[1],
                "rating": row[2],
                "comments": handle_lob_value(row[3]),
                "date": row[4]
            })
        
        return results
            
    except Exception as e:
        return []
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.get("/api/simple-payments/{lawyer_id}")
async def get_simple_payments(lawyer_id: int):
    """Simple payments endpoint"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT DISTINCT
                p.PAYMENTID,
                p.AMOUNT,
                p.METHOD,
                p.PAYMENTDATE,
                p.CLIENTID
            FROM PAYMENT p
            WHERE p.PAYMENTID IN (
                SELECT p2.PAYMENTID
                FROM PAYMENT p2
                JOIN INVOICE i ON p2.INVOICEID = i.INVOICEID
                JOIN CASEfile cf ON i.CASEID = cf.CASEID
                WHERE cf.LAWYERID = :lawyer_id
            )
            ORDER BY p.PAYMENTDATE DESC
        """, lawyer_id=lawyer_id)
        
        results = []
        for row in cursor.fetchall():
            results.append({
                "payment_id": row[0],
                "amount": float(row[1]) if row[1] else 0,
                "method": row[2],
                "payment_date": row[3],
                "client_id": row[4]
            })
        
        return results
            
    except Exception as e:
        return []
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ------------------------------
# DEBUG ENDPOINTS
# ------------------------------
@app.get("/api/debug/check-feedback/{lawyer_id}")
async def debug_check_feedback(lawyer_id: int):
    """Debug endpoint to check feedback data"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()
        
        # Check basic feedback count
        cursor.execute("SELECT COUNT(*) FROM feedback WHERE LawyerID = :lawyer_id", lawyer_id=lawyer_id)
        feedback_count = cursor.fetchone()[0]
        
        # Check sample feedback data
        cursor.execute("""
            SELECT FeedbackID, ClientID, LawyerID, Rating, Comments, FeedbackDate 
            FROM feedback 
            WHERE LawyerID = :lawyer_id 
            AND ROWNUM <= 3
        """, lawyer_id=lawyer_id)
        sample_feedback = cursor.fetchall()
        
        return {
            "feedback_count": feedback_count,
            "sample_feedback": sample_feedback,
            "message": f"Lawyer {lawyer_id} has {feedback_count} feedback entries"
        }
        
    except Exception as e:
        return {"error": str(e)}
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.get("/api/debug/check-payments/{lawyer_id}")
async def debug_check_payments(lawyer_id: int):
    """Debug endpoint to check payment relationships"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()
        
        results = {}
        
        # Check case files for lawyer
        cursor.execute("SELECT COUNT(*) FROM CASEfile WHERE LAWYERID = :lawyer_id", lawyer_id=lawyer_id)
        results["case_files_count"] = cursor.fetchone()[0]
        
        # Check payments for those cases
        cursor.execute("""
            SELECT COUNT(*) 
            FROM PAYMENT p
            JOIN INVOICE i ON p.INVOICEID = i.INVOICEID
            JOIN CASEfile cf ON i.CASEID = cf.CASEID
            WHERE cf.LAWYERID = :lawyer_id
        """, lawyer_id=lawyer_id)
        results["payments_count"] = cursor.fetchone()[0]
        
        return results
        
    except Exception as e:
        return {"error": str(e)}
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ---------- GET LAWYER PAYMENT SUMMARY ----------
@app.get("/api/lawyer-payment-summary/{lawyer_id}")
async def get_lawyer_payment_summary(lawyer_id: str):
    """Get payment summary for a lawyer - completed and pending payments"""
    conn = None
    cursor = None
    try:
        print(f"=== Fetching payment summary for lawyer ID: {lawyer_id} ===")
        
        # Validate lawyer_id
        if not lawyer_id or not lawyer_id.isdigit():
            raise HTTPException(status_code=400, detail="Invalid lawyer ID")
        
        conn = get_connection()
        cursor = conn.cursor()
        
        # First, verify the lawyer exists
        cursor.execute("SELECT COUNT(*) FROM LAWYER WHERE LAWYERID = :1", (int(lawyer_id),))
        lawyer_exists = cursor.fetchone()[0]
        
        if lawyer_exists == 0:
            raise HTTPException(status_code=404, detail="Lawyer not found")
        
        print(f"Lawyer {lawyer_id} exists, fetching payment summary...")
        
        # Get completed payments (invoices with status 'Paid')
        cursor.execute("""
            SELECT SUM(i.AMOUNT) as total_completed
            FROM INVOICE i
            JOIN CASEfile cf ON i.CASEID = cf.CASEID
            WHERE cf.LAWYERID = :1 
            AND i.STATUS = 'Paid'
        """, (int(lawyer_id),))
        
        completed_result = cursor.fetchone()
        total_completed = float(completed_result[0]) if completed_result[0] else 0
        
        # Get pending payments (invoices with status 'Pending' or 'Unpaid')
        cursor.execute("""
            SELECT SUM(i.AMOUNT) as total_pending
            FROM INVOICE i
            JOIN CASEfile cf ON i.CASEID = cf.CASEID
            WHERE cf.LAWYERID = :1 
            AND i.STATUS IN ('Pending', 'Unpaid', 'Due')
        """, (int(lawyer_id),))
        
        pending_result = cursor.fetchone()
        total_pending = float(pending_result[0]) if pending_result[0] else 0
        
        # Get total transactions count
        cursor.execute("""
            SELECT COUNT(*) as total_transactions
            FROM INVOICE i
            JOIN CASEfile cf ON i.CASEID = cf.CASEID
            WHERE cf.LAWYERID = :1
        """, (int(lawyer_id),))
        
        transactions_result = cursor.fetchone()
        total_transactions = transactions_result[0] if transactions_result[0] else 0
        
        print(f"Payment summary - Completed: {total_completed}, Pending: {total_pending}, Transactions: {total_transactions}")
        
        return {
            "success": True,
            "lawyer_id": lawyer_id,
            "completed_payments": total_completed,
            "pending_payments": total_pending,
            "total_transactions": total_transactions
        }
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching payment summary for lawyer {lawyer_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch payment summary: {str(e)}")
    finally:
        # Always close connections
        if cursor:
            cursor.close()
        if conn:
            conn.close()
# ---------- Recommendation ----------
@app.post("/api/recommend")
async def recommend(req: RecommendRequest):
    df_lawyers = transform_lawyer_db_to_csv_like(load_lawyers_from_db())
    if df_lawyers.empty:
        return {"results": [], "top_n": req.top_n or 5, "weights": tuple(req.weights or (0.7,0.2,0.1))}

    recommender = LawyerRecommender(df_lawyers)

    case_row = pd.Series({
        "Title": req.case_title or "",
        "Description": req.case_description or "",
        "Status": "Open",
        "PracticeArea": req.practice_area or "",
        "PreferredCity": req.preferred_city or ""
    })

    weights = tuple(req.weights) if req.weights and len(req.weights) == 3 else (0.7, 0.2, 0.1)
    top_n = req.top_n or 5

    results = recommender.recommend_from_case_row(case_row, top_n=top_n, weights=weights)
    return {"results": results, "top_n": top_n, "weights": weights}

# ---------- Legal Assistant Class ----------
class PakistaniLegalAIAssistant:
    def __init__(self):
        self.conn = get_connection()
    
    def analyze_case_description(self, case_text: str) -> dict:
        cursor = self.conn.cursor()
        
        analysis = {
            'detected_areas': [],
            'suggested_acts': [],
            'potential_issues': [],
            'estimated_duration': '',
            'success_probability': 0,
            'success_factors': []
        }
        
        case_text_lower = case_text.lower()
        
        # Basic keyword detection (simplified version)
        legal_areas = {
            'Criminal': ['crime', 'arrest', 'bail', 'offense', 'criminal'],
            'Civil': ['civil', 'lawsuit', 'dispute', 'contract', 'property'],
            'Family': ['family', 'divorce', 'custody', 'marriage', 'child'],
            'Corporate': ['corporate', 'business', 'company', 'contract'],
            'Property': ['property', 'real estate', 'land', 'house']
        }
        
        for area, keywords in legal_areas.items():
            for keyword in keywords:
                if keyword in case_text_lower:
                    analysis['detected_areas'].append(area)
                    break
        
        # Basic analysis
        if len(analysis['detected_areas']) > 0:
            analysis['estimated_duration'] = '3-6 months'
            analysis['success_probability'] = 70
            analysis['success_factors'] = ['Good documentation', 'Clear evidence', 'Experienced legal representation']
        
        cursor.close()
        return analysis
    
    def find_relevant_precedents(self, case_text: str, category: str = None, limit: int = 5) -> list:
        return []  # Simplified for now
    
    def generate_legal_strategy(self, case_details: dict) -> dict:
        return {
            'immediate_actions': ['Consult with lawyer', 'Gather all relevant documents'],
            'documentation_required': ['Identity proof', 'Case-related documents'],
            'legal_remedies': ['Legal consultation', 'Case filing if applicable'],
            'risk_factors': ['Case complexity', 'Documentation completeness'],
            'estimated_costs': 'Varies based on complexity'
        }

    def get_document_checklist(self, case_type: str) -> list:
        return [
            {
                'document': 'CNIC Copy',
                'description': 'National Identity Card',
                'mandatory': True,
                'priority': 1
            }
        ]

    def close(self):
        if self.conn:
            self.conn.close()

# Initialize Legal Assistant
legal_assistant = PakistaniLegalAIAssistant()

# ---------- Legal Assistant Endpoints ----------
@app.post("/api/analyze-case")
async def analyze_case(request: CaseAnalysisRequest):
    try:
        if not request.description:
            raise HTTPException(status_code=400, detail="Case description is required")
        
        analysis = legal_assistant.analyze_case_description(request.description)
        precedents = legal_assistant.find_relevant_precedents(request.description, request.case_type)
        strategy = legal_assistant.generate_legal_strategy({
            'case_type': request.case_type,
            'description': request.description
        })
        
        return {
            'success': True,
            'analysis': analysis,
            'precedents': precedents,
            'strategy': strategy,
            'summary': {
                'legal_areas': analysis['detected_areas'],
                'key_considerations': analysis['potential_issues'],
                'confidence_level': f"{analysis['success_probability']}%"
            }
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ---------- Background task to update overdue invoices and close cases ----------
def update_overdue_invoices_and_cases():
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()
        
        current_date = datetime.now().date()
        
        # Update overdue invoices
        cursor.execute("""
            UPDATE INVOICE 
            SET STATUS = 'Overdue' 
            WHERE STATUS = 'Pending' 
            AND DUEDATE < TO_DATE(:1, 'YYYY-MM-DD')
        """, (current_date.strftime('%Y-%m-%d'),))
        
        invoice_updated_count = cursor.rowcount
        
        # Close cases where closed date has passed
        cursor.execute("""
            UPDATE CASEFILE 
            SET STATUS = 'Closed' 
            WHERE STATUS IN ('Open', 'In Progress') 
            AND CLOSEDDATE < TO_DATE(:1, 'YYYY-MM-DD')
        """, (current_date.strftime('%Y-%m-%d'),))
        
        case_updated_count = cursor.rowcount
        
        conn.commit()
        
        if invoice_updated_count > 0 or case_updated_count > 0:
            print(f"Updated {invoice_updated_count} invoices to Overdue status")
            print(f"Updated {case_updated_count} cases to Closed status")
            
    except Exception as e:
        print(f"Error updating overdue invoices and cases: {str(e)}")
        if conn:
            conn.rollback()
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# Schedule the task to run daily at midnight
scheduler = BackgroundScheduler()
scheduler.add_job(update_overdue_invoices_and_cases, 'cron', hour=0, minute=0)
scheduler.start()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000, reload=True)