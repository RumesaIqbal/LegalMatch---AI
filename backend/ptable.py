import pandas as pd
import oracledb
import re
from pathlib import Path

# ===============================
# HELPERS
# ===============================

def extract_number(value):
    if pd.isna(value):
        return 0
    match = re.search(r"\d+(\.\d+)?", str(value))
    return float(match.group()) if match else 0

def clean_date(value):
    try:
        return pd.to_datetime(value, errors="coerce").strftime("%Y-%m-%d")
    except:
        return None

# ===============================
# FILE PATHS
# ===============================
BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"

# Define ALL CSV file paths
CASES_CSV = DATA_DIR / "Cases.csv"
INVOICES_CSV = DATA_DIR / "Invoices.csv" 
FEEDBACK_CSV = DATA_DIR / "Feedbacks.csv"
PAYMENT_CSV = DATA_DIR / "Payments.csv"

# ===============================
# ORACLE CONNECTION
# ===============================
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


# ===============================
# LOAD CSV
# ===============================
def load_csv(path):
    if not path.exists():
        print(f"❌ FILE NOT FOUND: {path}")
        return pd.DataFrame()

    try:
        df = pd.read_csv(path)
        df.columns = df.columns.str.strip()
        print(f"✅ Loaded {len(df)} rows from {path.name}")
        return df
    except Exception as e:
        print(f"❌ Error loading {path.name}: {e}")
        return pd.DataFrame()

# Load all CSV files
print("🔄 Loading CSV files...")
df_cases = load_csv(CASES_CSV)
df_invoices = load_csv(INVOICES_CSV)
df_feedback = load_csv(FEEDBACK_CSV)
df_payment = load_csv(PAYMENT_CSV)

# ===============================
# INSERT CASEFILE
# ===============================
def import_cases(conn, df):
    if df.empty:
        print("No case data to import.")
        return

    cursor = conn.cursor()
    success_count = 0
    error_count = 0

    for _, row in df.iterrows():
        try:
            cursor.execute("""
                INSERT INTO CASEFILE (
                    CaseID, Title, Description, Status,
                    FiledDate, ClosedDate,
                    ClientID, LawyerID, CourtID
                ) VALUES (
                    :1, :2, :3, :4,
                    TO_DATE(:5, 'YYYY-MM-DD'),
                    TO_DATE(:6, 'YYYY-MM-DD'),
                    :7, :8, :9
                )
            """, (
                int(row.get("CaseID", 0)),
                str(row.get("Title", "")),
                str(row.get("Description", "")),
                str(row.get("Status", "")),
                clean_date(row.get("FiledDate")),
                clean_date(row.get("ClosedDate")),
                int(row.get("ClientID", 0)),
                int(row.get("LawyerID", 0)),
                int(row.get("CourtID", 0)) if not pd.isna(row.get("CourtID")) else 1
            ))
            success_count += 1
        except oracledb.IntegrityError:
            print(f"⚠️ Case already exists: ID={row.get('CaseID')}")
            error_count += 1
        except Exception as e:
            print(f"❌ Case insert error for ID {row.get('CaseID')}: {e}")
            error_count += 1

    cursor.close()
    print(f"📁 Case import complete. Success: {success_count}, Errors: {error_count}")

# ===============================
# INSERT INVOICE
# ===============================
def import_invoices(conn, df):
    if df.empty:
        print("No invoice data to import.")
        return

    cursor = conn.cursor()
    success_count = 0
    error_count = 0

    for _, row in df.iterrows():
        amount = extract_number(row.get("Amount"))

        try:
            cursor.execute("""
                INSERT INTO INVOICE (
                    InvoiceID, CaseID, Amount,
                    IssueDate, DueDate, Status
                ) VALUES (
                    :1, :2, :3,
                    TO_DATE(:4, 'YYYY-MM-DD'),
                    TO_DATE(:5, 'YYYY-MM-DD'),
                    :6
                )
            """, (
                int(row.get("InvoiceID", 0)),
                int(row.get("CaseID", 0)),
                amount,
                clean_date(row.get("IssueDate") or row.get("IssuedDate")),
                clean_date(row.get("DueDate")),
                str(row.get("Status", ""))
            ))
            success_count += 1
        except oracledb.IntegrityError:
            print(f"⚠️ Invoice already exists: ID={row.get('InvoiceID')}")
            error_count += 1
        except Exception as e:
            print(f"❌ Invoice insert error for ID {row.get('InvoiceID')}: {e}")
            error_count += 1

    cursor.close()
    print(f"🧾 Invoice import complete. Success: {success_count}, Errors: {error_count}")

# ===============================
# INSERT FEEDBACK
# ===============================
def import_feedback(conn, df):
    if df.empty:
        print("No feedback data to import.")
        return

    cursor = conn.cursor()
    success_count = 0
    error_count = 0

    for _, row in df.iterrows():
        try:
            cursor.execute("""
                INSERT INTO FEEDBACK (
                    FeedbackID, ClientID, LawyerID,
                    Rating, Comments, FeedbackDate
                ) VALUES (
                    :1, :2, :3, :4, :5,
                    TO_DATE(:6, 'YYYY-MM-DD')
                )
            """, (
                int(row.get("FeedbackID", 0)),
                int(row.get("ClientID", 0)),
                int(row.get("LawyerID", 0)),
                int(row.get("Rating", 0)),
                str(row.get("Comments", "")),
                clean_date(row.get("Date") or row.get("FeedbackDate"))
            ))
            success_count += 1
        except oracledb.IntegrityError:
            print(f"⚠️ Feedback already exists: ID={row.get('FeedbackID')}")
            error_count += 1
        except Exception as e:
            print(f"❌ Feedback insert error for ID {row.get('FeedbackID')}: {e}")
            error_count += 1

    cursor.close()
    print(f"💬 Feedback import complete. Success: {success_count}, Errors: {error_count}")

# ===============================
# INSERT PAYMENT
# ===============================
def import_payment(conn, df):
    if df.empty:
        print("No payment data to import.")
        return

    cursor = conn.cursor()
    success_count = 0
    error_count = 0

    for _, row in df.iterrows():
        amount = extract_number(row.get("Amount"))

        try:
            cursor.execute("""
                INSERT INTO PAYMENT (
                    PaymentID, InvoiceID, ClientID,
                    PaymentDate, Amount, Method
                ) VALUES (
                    :1, :2, :3,
                    TO_DATE(:4, 'YYYY-MM-DD'),
                    :5, :6
                )
            """, (
                int(row.get("PaymentID", 0)),
                int(row.get("InvoiceID", 0)),
                int(row.get("ClientID", 0)),
                clean_date(row.get("PaymentDate")),
                amount,
                str(row.get("Method", ""))
            ))
            success_count += 1
        except oracledb.IntegrityError:
            print(f"⚠️ Payment already exists: ID={row.get('PaymentID')}")
            error_count += 1
        except Exception as e:
            print(f"❌ Payment insert error for ID {row.get('PaymentID')}: {e}")
            error_count += 1

    cursor.close()
    print(f"💰 Payment import complete. Success: {success_count}, Errors: {error_count}")

# ===============================
# MAIN EXECUTION
# ===============================
def run_import():
    try:
        conn = get_connection()
        print("✅ Connected to Oracle DB.\n")

        # Import all data
        import_cases(conn, df_cases)
        import_invoices(conn, df_invoices)
        import_feedback(conn, df_feedback)
        import_payment(conn, df_payment)

        conn.commit()
        conn.close()
        print("\n🎉 IMPORT COMPLETE — All CSV data processed.")

    except Exception as e:
        print("❌ IMPORT FAILED:", e)

if __name__ == "__main__":
    run_import()