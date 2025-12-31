from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
import oracledb
# Add these imports at the top if not already present
from pydantic import BaseModel
from typing import Optional
app = FastAPI(title="Admin Dashboard API")

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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
# Helpers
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

# ------------------------------
# Normalizers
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
        "Availability": safe_str(data.get("AVAILABILITY"))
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



# ------------------------------
# Routes
# ------------------------------

# --- Clients ---
@app.get("/api/admin/clients")
def get_clients(search: str = Query(default="")):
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
def get_client(client_id: int):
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
def get_lawyers(search: str = Query(default="")):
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
def get_cases():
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
def get_case(case_id: int):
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
def get_invoices():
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

# --- Enhanced Delete client ---
@app.delete("/api/admin/clients/{client_id}")
def delete_client(client_id: int):
    conn = None
    cursor = None
    try:
        print(f"=== Starting delete operation for client ID: {client_id} ===")
        
        conn = get_connection()
        cursor = conn.cursor()

        # First check if client exists and get their email
        cursor.execute("SELECT ClientID, Name, Email FROM client WHERE ClientID = :id", [client_id])
        client_result = cursor.fetchone()
        
        if not client_result:
            print(f"❌ Client {client_id} not found")
            raise HTTPException(status_code=404, detail=f"Client with ID {client_id} not found")

        client_id, client_name, client_email = client_result
        print(f"✅ Found client: {client_name} (ID: {client_id}, Email: {client_email})")

        # Track deleted records count
        deleted_counts = {
            "payments": 0,
            "invoices": 0,
            "feedback": 0,
            "casefiles": 0,
            "bookings": 0
        }

        # STEP 1: Get all related case IDs for this client
        cursor.execute("SELECT CaseID FROM casefile WHERE ClientID = :id", [client_id])
        case_results = cursor.fetchall()
        case_ids = [row[0] for row in case_results]
        print(f"📊 Found {len(case_ids)} related cases: {case_ids}")

        # STEP 2: Delete related records in correct order

        # 2a. Delete PAYMENTS through INVOICES through CASEFILE
        if case_ids:
            print("🔄 Processing payments through invoices...")
            for case_id in case_ids:
                # Get invoice IDs for this case
                cursor.execute("SELECT InvoiceID FROM invoice WHERE CaseID = :case_id", [case_id])
                invoice_results = cursor.fetchall()
                invoice_ids = [row[0] for row in invoice_results]
                
                # Delete payments for these invoices
                for invoice_id in invoice_ids:
                    cursor.execute("DELETE FROM payment WHERE InvoiceID = :invoice_id", [invoice_id])
                    deleted_counts["payments"] += cursor.rowcount
            print(f"✅ Deleted {deleted_counts['payments']} related payments")

        # 2b. Delete INVOICES through CASEFILE
        if case_ids:
            print("🔄 Processing invoices through cases...")
            for case_id in case_ids:
                cursor.execute("DELETE FROM invoice WHERE CaseID = :case_id", [case_id])
                deleted_counts["invoices"] += cursor.rowcount
            print(f"✅ Deleted {deleted_counts['invoices']} related invoices")

        # STEP 3: Delete FEEDBACK (direct ClientID reference)
        print("🔄 Processing feedback...")
        cursor.execute("DELETE FROM feedback WHERE ClientID = :id", [client_id])
        deleted_counts["feedback"] = cursor.rowcount
        print(f"✅ Deleted {deleted_counts['feedback']} related feedback entries")

        # STEP 4: Delete CASEFILE (direct ClientID reference)
        print("🔄 Processing casefiles...")
        cursor.execute("DELETE FROM casefile WHERE ClientID = :id", [client_id])
        deleted_counts["casefiles"] = cursor.rowcount
        print(f"✅ Deleted {deleted_counts['casefiles']} related casefiles")

        # STEP 5: Delete BOOKINGS (using client_email from client table)
        print("🔄 Processing bookings...")
        cursor.execute("DELETE FROM bookings WHERE client_email = :email", [client_email])
        deleted_counts["bookings"] = cursor.rowcount
        print(f"✅ Deleted {deleted_counts['bookings']} related bookings")

        # STEP 6: Verify no more constraints exist
        print("🔍 Verifying no constraints remain...")
        
        # Check if any casefiles still exist for this client
        cursor.execute("SELECT COUNT(*) FROM casefile WHERE ClientID = :id", [client_id])
        remaining_cases = cursor.fetchone()[0]
        
        if remaining_cases > 0:
            raise Exception(f"Still found {remaining_cases} casefiles for client {client_id}")

        # STEP 7: Finally delete the CLIENT
        print(f"🗑️ Deleting client {client_id}...")
        cursor.execute("DELETE FROM client WHERE ClientID = :id", [client_id])
        
        client_deleted = cursor.rowcount
        conn.commit()
        
        print(f"✅ Successfully deleted client {client_id}. Rows affected: {client_deleted}")

        return {
            "success": True, 
            "message": f"Client '{client_name}' (ID: {client_id}) deleted successfully",
            "deleted_client": client_deleted,
            "related_records_deleted": deleted_counts
        }

    except HTTPException:
        if conn:
            conn.rollback()
        raise
    except Exception as e:
        print(f"❌ Error deleting client {client_id}: {str(e)}")
        if conn:
            conn.rollback()
        
        # Provide more specific error messages
        error_msg = str(e)
        if "ORA-02292" in error_msg:
            # Let's debug what's still linked
            try:
                debug_info = debug_client_constraints_internal(client_id)
                raise HTTPException(
                    status_code=500, 
                    detail=f"Cannot delete client. Related records found: {debug_info}"
                )
            except:
                raise HTTPException(
                    status_code=500, 
                    detail="Cannot delete client due to existing related records. Please use the debug endpoint to see details."
                )
        else:
            raise HTTPException(
                status_code=500, 
                detail=f"Failed to delete client: {error_msg}"
            )
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


def debug_client_constraints_internal(client_id: int):
    """Internal function to debug constraints without HTTP response"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        # Get client info
        cursor.execute("SELECT ClientID, Name, Email FROM client WHERE ClientID = :id", [client_id])
        client = cursor.fetchone()
        if not client:
            return "Client not found"
        
        client_id, client_name, client_email = client

        # Check all constraints
        constraints = {}
        
        # Casefile
        cursor.execute("SELECT COUNT(*) FROM casefile WHERE ClientID = :id", [client_id])
        constraints["casefile"] = cursor.fetchone()[0]
        
        # Feedback
        cursor.execute("SELECT COUNT(*) FROM feedback WHERE ClientID = :id", [client_id])
        constraints["feedback"] = cursor.fetchone()[0]
        
        # Bookings
        cursor.execute("SELECT COUNT(*) FROM bookings WHERE client_email = :email", [client_email])
        constraints["bookings"] = cursor.fetchone()[0]
        
        # Invoices through cases
        cursor.execute("""
            SELECT COUNT(*) FROM invoice i 
            JOIN casefile c ON i.CaseID = c.CaseID 
            WHERE c.ClientID = :id
        """, [client_id])
        constraints["invoices"] = cursor.fetchone()[0]
        
        # Payments through invoices
        cursor.execute("""
            SELECT COUNT(*) FROM payment p 
            JOIN invoice i ON p.InvoiceID = i.InvoiceID 
            JOIN casefile c ON i.CaseID = c.CaseID 
            WHERE c.ClientID = :id
        """, [client_id])
        constraints["payments"] = cursor.fetchone()[0]

        # Get sample case IDs that are still linked
        cursor.execute("SELECT CaseID FROM casefile WHERE ClientID = :id", [client_id])
        case_ids = [row[0] for row in cursor.fetchall()]

        return {
            "client": f"{client_name} (ID: {client_id})",
            "constraints": constraints,
            "blocking_case_ids": case_ids
        }

    except Exception as e:
        return f"Debug error: {str(e)}"
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.delete("/api/admin/clients/{client_id}/force")
def force_delete_client(client_id: int):
    """Force delete client by first NULLifying foreign keys in casefile"""
    conn = None
    cursor = None
    try:
        print(f"=== Starting FORCE delete operation for client ID: {client_id} ===")
        
        conn = get_connection()
        cursor = conn.cursor()

        # First check if client exists
        cursor.execute("SELECT ClientID, Name, Email FROM client WHERE ClientID = :id", [client_id])
        client_result = cursor.fetchone()
        
        if not client_result:
            raise HTTPException(status_code=404, detail=f"Client with ID {client_id} not found")

        client_id, client_name, client_email = client_result
        print(f"✅ Found client: {client_name} (ID: {client_id})")

        # STEP 1: Update casefile to NULL the ClientID instead of deleting
        print("🔄 NULLifying ClientID in casefile...")
        cursor.execute("UPDATE casefile SET ClientID = NULL WHERE ClientID = :id", [client_id])
        cases_updated = cursor.rowcount
        print(f"✅ Updated {cases_updated} casefiles to NULL ClientID")

        # STEP 2: Delete other related records
        deleted_counts = {"feedback": 0, "bookings": 0}
        
        # Delete feedback
        cursor.execute("DELETE FROM feedback WHERE ClientID = :id", [client_id])
        deleted_counts["feedback"] = cursor.rowcount
        print(f"✅ Deleted {deleted_counts['feedback']} feedback entries")

        # Delete bookings
        cursor.execute("DELETE FROM bookings WHERE client_email = :email", [client_email])
        deleted_counts["bookings"] = cursor.rowcount
        print(f"✅ Deleted {deleted_counts['bookings']} bookings")

        # STEP 3: Delete the client
        print(f"🗑️ Deleting client {client_id}...")
        cursor.execute("DELETE FROM client WHERE ClientID = :id", [client_id])
        client_deleted = cursor.rowcount
        
        conn.commit()
        
        print(f"✅ Successfully force-deleted client {client_id}")

        return {
            "success": True, 
            "message": f"Client '{client_name}' (ID: {client_id}) force-deleted successfully",
            "deleted_client": client_deleted,
            "casefiles_updated": cases_updated,
            "other_records_deleted": deleted_counts,
            "note": "Casefiles were preserved but ClientID was set to NULL"
        }

    except Exception as e:
        if conn:
            conn.rollback()
        print(f"❌ Error force-deleting client {client_id}: {str(e)}")
        raise HTTPException(
            status_code=500, 
            detail=f"Force delete failed: {str(e)}"
        )
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# --- Enhanced Delete lawyer ---
@app.delete("/api/admin/lawyers/{lawyer_id}")
def delete_lawyer(lawyer_id: int):
    conn = None
    cursor = None
    try:
        print(f"=== Starting delete operation for lawyer ID: {lawyer_id} ===")
        
        conn = get_connection()
        cursor = conn.cursor()

        # First check if lawyer exists
        cursor.execute("SELECT LawyerID, Name FROM lawyer WHERE LawyerID = :id", [lawyer_id])
        lawyer_result = cursor.fetchone()
        
        if not lawyer_result:
            print(f"❌ Lawyer {lawyer_id} not found")
            raise HTTPException(status_code=404, detail=f"Lawyer with ID {lawyer_id} not found")

        lawyer_name = lawyer_result[1]
        print(f"✅ Found lawyer: {lawyer_name} (ID: {lawyer_id})")

        # Check for related records and handle them manually
        # 1. Get related case IDs
        cursor.execute("SELECT CaseID FROM casefile WHERE LawyerID = :id", [lawyer_id])
        case_ids = [row[0] for row in cursor.fetchall()]
        print(f"📊 Found {len(case_ids)} related cases")

        # 2. Handle related records
        if case_ids:
            # Delete payments first
            for case_id in case_ids:
                cursor.execute("""
                    DELETE FROM payment 
                    WHERE InvoiceID IN (SELECT InvoiceID FROM invoice WHERE CaseID = :case_id)
                """, [case_id])
            
            # Delete invoices
            for case_id in case_ids:
                cursor.execute("DELETE FROM invoice WHERE CaseID = :case_id", [case_id])
            
            # Update casefiles to remove lawyer reference (set to NULL instead of deleting)
            cursor.execute("UPDATE casefile SET LawyerID = NULL WHERE LawyerID = :id", [lawyer_id])
            print(f"✅ Updated {len(case_ids)} cases to remove lawyer reference")

        # 3. Delete related bookings
        cursor.execute("DELETE FROM bookings WHERE Lawyer_ID = :id", [lawyer_id])
        booking_count = cursor.rowcount
        print(f"✅ Deleted {booking_count} related bookings")

        # 4. Delete related feedback
        cursor.execute("DELETE FROM feedback WHERE LawyerID = :id", [lawyer_id])
        feedback_count = cursor.rowcount
        print(f"✅ Deleted {feedback_count} related feedback entries")

        # 5. Finally delete the lawyer
        print(f"🗑️ Deleting lawyer {lawyer_id}...")
        cursor.execute("DELETE FROM lawyer WHERE LawyerID = :id", [lawyer_id])
        
        rows_deleted = cursor.rowcount
        conn.commit()
        
        print(f"✅ Successfully deleted lawyer {lawyer_id}. Rows affected: {rows_deleted}")

        return {
            "success": True, 
            "message": f"Lawyer '{lawyer_name}' (ID: {lawyer_id}) deleted successfully",
            "deleted_lawyer_id": lawyer_id,
            "related_cases_handled": len(case_ids),
            "related_bookings_deleted": booking_count,
            "related_feedback_deleted": feedback_count
        }

    except HTTPException:
        if conn:
            conn.rollback()
        raise
    except Exception as e:
        print(f"❌ Error deleting lawyer {lawyer_id}: {str(e)}")
        if conn:
            conn.rollback()
        # Provide more specific error messages
        if "ORA-02292" in str(e):  # Integrity constraint violation
            raise HTTPException(
                status_code=500, 
                detail="Cannot delete lawyer due to existing related records. Please contact administrator."
            )
        raise HTTPException(
            status_code=500, 
            detail=f"Failed to delete lawyer: {str(e)}"
        )
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# --- Dashboard Stats ---
@app.get("/api/admin/dashboard-stats")
def get_dashboard_stats():
    with get_connection() as conn:
        cur = conn.cursor()
        
        # Get total counts
        cur.execute("SELECT COUNT(*) FROM client")
        total_clients = cur.fetchone()[0]
        
        cur.execute("SELECT COUNT(*) FROM lawyer")
        total_lawyers = cur.fetchone()[0]
        
        cur.execute("SELECT COUNT(*) FROM casefile")
        total_cases = cur.fetchone()[0]
        
        cur.execute("SELECT COUNT(*) FROM casefile WHERE Status = 'Closed'")
        closed_cases = cur.fetchone()[0]
        
        # Get admin info
        cur.execute("SELECT * FROM admin WHERE ROWNUM = 1")
        admin_row = cur.fetchone()
        admin = {}
        if admin_row:
            columns = [col[0] for col in cur.description]
            admin = normalize_admin(admin_row, columns)
        
        return {
            "total_clients": total_clients,
            "total_lawyers": total_lawyers,
            "total_cases": total_cases,
            "closed_cases": closed_cases,
            "admin": admin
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

# --- Debug endpoints for testing ---
@app.get("/api/admin/debug/client/{client_id}")
def debug_client_info(client_id: int):
    """Debug endpoint to check client and related data before deletion"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        # Client info
        cursor.execute("SELECT * FROM client WHERE ClientID = :id", [client_id])
        client = cursor.fetchone()
        
        if not client:
            return {"error": "Client not found"}
        
        columns = [col[0] for col in cursor.description]
        client_data = dict(zip(columns, client))

        # Related cases
        cursor.execute("SELECT COUNT(*) as case_count FROM casefile WHERE ClientID = :id", [client_id])
        case_count = cursor.fetchone()[0]

        # Related bookings
        cursor.execute("""
            SELECT COUNT(*) as booking_count FROM bookings 
            WHERE client_email = (SELECT email FROM client WHERE clientid = :id)
        """, [client_id])
        booking_count = cursor.fetchone()[0]

        # Related feedback
        cursor.execute("SELECT COUNT(*) as feedback_count FROM feedback WHERE ClientID = :id", [client_id])
        feedback_count = cursor.fetchone()[0]

        return {
            "client": client_data,
            "related_data": {
                "cases": case_count,
                "bookings": booking_count,
                "feedback": feedback_count
            }
        }

    except Exception as e:
        return {"error": str(e)}
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.get("/api/admin/debug/lawyer/{lawyer_id}")
def debug_lawyer_info(lawyer_id: int):
    """Debug endpoint to check lawyer and related data before deletion"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        # Lawyer info
        cursor.execute("SELECT * FROM lawyer WHERE LawyerID = :id", [lawyer_id])
        lawyer = cursor.fetchone()
        
        if not lawyer:
            return {"error": "Lawyer not found"}
        
        columns = [col[0] for col in cursor.description]
        lawyer_data = dict(zip(columns, lawyer))

        # Related data counts
        cursor.execute("SELECT COUNT(*) as case_count FROM casefile WHERE LawyerID = :id", [lawyer_id])
        case_count = cursor.fetchone()[0]

        cursor.execute("SELECT COUNT(*) as booking_count FROM bookings WHERE Lawyer_ID = :id", [lawyer_id])
        booking_count = cursor.fetchone()[0]

        cursor.execute("SELECT COUNT(*) as feedback_count FROM feedback WHERE LawyerID = :id", [lawyer_id])
        feedback_count = cursor.fetchone()[0]

        return {
            "lawyer": lawyer_data,
            "related_data": {
                "cases": case_count,
                "bookings": booking_count,
                "feedback": feedback_count
            }
        }

    except Exception as e:
        return {"error": str(e)}
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# --- Health check ---
@app.get("/api/admin/health")
def health_check():
    try:
        with get_connection() as conn:
            cur = conn.cursor()
            cur.execute("SELECT 1 FROM DUAL")
            result = cur.fetchone()
            return {
                "status": "healthy",
                "database": "connected",
                "message": "Admin API is running successfully"
            }
    except Exception as e:
        return {
            "status": "unhealthy",
            "database": "disconnected",
            "error": str(e)
        }

# --- Run server ---
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000, reload=True)