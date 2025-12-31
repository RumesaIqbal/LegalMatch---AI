# payf.py
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import oracledb

app = FastAPI(title="Feedback & Payment API")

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
# Helper Functions
# ------------------------------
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
        try:
            return value.read()
        except:
            return str(value)
    else:
        return value

# ------------------------------
# DASHBOARD STATISTICS ENDPOINTS
# ------------------------------

@app.get("/api/dashboard/stats/{lawyer_id}")
async def get_lawyer_dashboard_stats(lawyer_id: int):
    """Get dashboard statistics for a lawyer"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        # Total Bookings
        cursor.execute("""
            SELECT COUNT(*) 
            FROM bookings 
            WHERE LawyerID = :lawyer_id
        """, lawyer_id=lawyer_id)
        total_bookings = cursor.fetchone()[0]

        # Completed Cases
        cursor.execute("""
            SELECT COUNT(*) 
            FROM CASEfile 
            WHERE LawyerID = :lawyer_id AND Status = 'Completed'
        """, lawyer_id=lawyer_id)
        completed_cases = cursor.fetchone()[0]

        # Pending Requests (consultation requests)
        cursor.execute("""
            SELECT COUNT(*) 
            FROM consultation_requests 
            WHERE LawyerID = :lawyer_id AND Status = 'Pending'
        """, lawyer_id=lawyer_id)
        pending_requests = cursor.fetchone()[0]

        # Active Bookings (ongoing cases)
        cursor.execute("""
            SELECT COUNT(*) 
            FROM CASEfile 
            WHERE LawyerID = :lawyer_id AND Status IN ('In Progress', 'Active', 'Pending')
        """, lawyer_id=lawyer_id)
        active_bookings = cursor.fetchone()[0]

        return {
            "total_bookings": total_bookings,
            "completed_cases": completed_cases,
            "pending_requests": pending_requests,
            "active_bookings": active_bookings,
            "success": True
        }
            
    except Exception as e:
        print(f"Error getting dashboard stats: {str(e)}")
        return {
            "total_bookings": 0,
            "completed_cases": 0,
            "pending_requests": 0,
            "active_bookings": 0,
            "success": False,
            "error": str(e)
        }
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.get("/api/lawyer-bookings/{lawyer_id}")
async def get_lawyer_bookings(lawyer_id: int):
    """Get all bookings for a specific lawyer"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT 
                b.BookingID,
                b.ClientID,
                b.BookingDate,
                b.Status,
                b.CaseDescription,
                c.Name as client_name,
                c.Email as client_email,
                c.Phone as client_phone
            FROM bookings b
            JOIN client c ON b.ClientID = c.ClientID
            WHERE b.LawyerID = :lawyer_id
            ORDER BY b.BookingDate DESC
        """, lawyer_id=lawyer_id)
        
        bookings_list = []
        for row in cursor.fetchall():
            booking_data = {
                "booking_id": row[0],
                "client_id": row[1],
                "booking_date": row[2],
                "status": row[3],
                "case_description": handle_lob_value(row[4]),
                "client_name": handle_lob_value(row[5]),
                "client_email": handle_lob_value(row[6]),
                "client_phone": handle_lob_value(row[7])
            }
            bookings_list.append(booking_data)

        return bookings_list
            
    except Exception as e:
        print(f"Error getting lawyer bookings: {str(e)}")
        return []
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.get("/api/lawyer-requests/{lawyer_id}")
async def get_lawyer_requests(lawyer_id: int):
    """Get all consultation requests for a lawyer"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT 
                cr.RequestID,
                cr.ClientID,
                cr.RequestDate,
                cr.Status,
                cr.CaseDescription,
                cr.PreferredDate,
                c.Name as client_name,
                c.Email as client_email,
                c.Phone as client_phone
            FROM consultation_requests cr
            JOIN client c ON cr.ClientID = c.ClientID
            WHERE cr.LawyerID = :lawyer_id
            ORDER BY cr.RequestDate DESC
        """, lawyer_id=lawyer_id)
        
        requests_list = []
        for row in cursor.fetchall():
            request_data = {
                "request_id": row[0],
                "client_id": row[1],
                "request_date": row[2],
                "status": row[3],
                "case_description": handle_lob_value(row[4]),
                "preferred_date": row[5],
                "client_name": handle_lob_value(row[6]),
                "client_email": handle_lob_value(row[7]),
                "client_phone": handle_lob_value(row[8])
            }
            requests_list.append(request_data)

        return requests_list
            
    except Exception as e:
        print(f"Error getting lawyer requests: {str(e)}")
        return []
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ------------------------------
# UPDATE REQUEST STATUS
# ------------------------------

@app.put("/api/update-request-status/{request_id}")
async def update_request_status(request_id: int, status: str):
    """Update consultation request status"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            UPDATE consultation_requests 
            SET Status = :status 
            WHERE RequestID = :request_id
        """, status=status, request_id=request_id)
        
        conn.commit()

        return {"success": True, "message": f"Request status updated to {status}"}
            
    except Exception as e:
        print(f"Error updating request status: {str(e)}")
        return {"success": False, "error": str(e)}
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ------------------------------
# UPDATE BOOKING STATUS
# ------------------------------

@app.put("/api/update-booking-status/{booking_id}")
async def update_booking_status(booking_id: int, status: str):
    """Update booking status"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            UPDATE bookings 
            SET Status = :status 
            WHERE BookingID = :booking_id
        """, status=status, booking_id=booking_id)
        
        conn.commit()

        return {"success": True, "message": f"Booking status updated to {status}"}
            
    except Exception as e:
        print(f"Error updating booking status: {str(e)}")
        return {"success": False, "error": str(e)}
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ------------------------------
# FIXED DATABASE ENDPOINTS
# ------------------------------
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

@app.get("/api/debug/check-tables")
async def debug_check_tables():
    """Check if required tables exist"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        tables_to_check = ['bookings', 'consultation_requests', 'CASEfile', 'client']
        results = {}

        for table in tables_to_check:
            try:
                cursor.execute(f"SELECT COUNT(*) FROM {table} WHERE ROWNUM = 1")
                results[table] = {"exists": True, "has_data": cursor.fetchone()[0] > 0}
            except:
                results[table] = {"exists": False, "has_data": False}

        return results
            
    except Exception as e:
        return {"error": str(e)}
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.get("/api/debug/table-structure/{table_name}")
async def debug_table_structure(table_name: str):
    """Check table structure"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT column_name, data_type, nullable 
            FROM user_tab_columns 
            WHERE table_name = UPPER(:table_name)
            ORDER BY column_id
        """, table_name=table_name)
        
        columns = []
        for row in cursor.fetchall():
            columns.append({
                "column_name": row[0],
                "data_type": row[1],
                "nullable": row[2]
            })

        return {
            "table_name": table_name,
            "columns": columns
        }
            
    except Exception as e:
        return {"error": str(e)}
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ------------------------------
# EXISTING ENDPOINTS (keep these)
# ------------------------------
@app.get("/api/feedback")
async def get_all_feedback():
    """Get all feedback from database"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT FeedbackID, ClientID, LawyerID, Rating, Comments, FeedbackDate
            FROM feedback 
            ORDER BY FeedbackDate DESC
        """)
        
        feedback_list = []
        for row in cursor.fetchall():
            feedback_data = {
                "feedback_id": row[0],
                "client_id": row[1],
                "lawyer_id": row[2],
                "rating": row[3],
                "comments": handle_lob_value(row[4]),
                "feedback_date": row[5]
            }
            feedback_list.append(feedback_data)

        return feedback_list
            
    except Exception as e:
        print(f"Error getting all feedback: {str(e)}")
        return []
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

@app.get("/api/payments")
async def get_all_payments():
    """Get all payments from database"""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT p.PAYMENTID, p.AMOUNT, p.METHOD, p.PAYMENTDATE, c.Name as client_name
            FROM PAYMENT p
            JOIN client c ON p.CLIENTID = c.CLIENTID
            ORDER BY p.PAYMENTDATE DESC
        """)
        
        payments_list = []
        for row in cursor.fetchall():
            payment_data = {
                "payment_id": row[0],
                "amount": float(row[1]) if row[1] else 0,
                "method": row[2],
                "payment_date": row[3],
                "client_name": handle_lob_value(row[4])
            }
            payments_list.append(payment_data)

        return payments_list
            
    except Exception as e:
        print(f"Error getting all payments: {str(e)}")
        return []
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# ------------------------------
# ALTERNATIVE ENDPOINTS
# ------------------------------
@app.get("/api/feedback/lawyer/{lawyer_id}")
async def get_feedback_by_lawyer_alt(lawyer_id: int):
    """Alternative endpoint to get feedback for a lawyer"""
    return await get_feedback_by_lawyer(lawyer_id)

@app.get("/api/payments/lawyer/{lawyer_id}")
async def get_payments_by_lawyer_alt(lawyer_id: int):
    """Alternative endpoint to get payments for a lawyer"""
    return await get_payments_by_lawyer(lawyer_id)

# ------------------------------
# TEST ENDPOINTS
# ------------------------------
@app.get("/api/test-dashboard/{lawyer_id}")
async def test_dashboard(lawyer_id: int):
    """Simple test endpoint for dashboard data"""
    return {
        "total_bookings": 15,
        "completed_cases": 8,
        "pending_requests": 3,
        "active_bookings": 4,
        "success": True,
        "message": "Test data - replace with real database queries"
    }

@app.get("/api/test-connection")
async def test_connection():
    """Test database connection"""
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT 1 FROM DUAL")
        result = cursor.fetchone()
        return {
            "status": "success", 
            "message": "Database connection working",
            "test_result": result[0]
        }
    except Exception as e:
        return {
            "status": "error",
            "message": str(e)
        }
    finally:
        if conn:
            conn.close()

# ------------------------------
# HEALTH CHECK AND ROOT
# ------------------------------
@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "message": "Feedback & Payment API is running on port 8001 - COMPLETE VERSION"
    }

@app.get("/")
async def root():
    return {"message": "Feedback & Payment API - Running on port 8001 - COMPLETE VERSION"}

# ------------------------------
# Run Server on PORT 8001
# ------------------------------
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8001, reload=True)