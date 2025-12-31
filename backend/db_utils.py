import pandas as pd
import oracledb
import re
from pathlib import Path

# ===============================
# HELPERS
# ===============================

def extract_number(value):
    """Extract numeric value from strings like 'PKR 10000' or '80%'. Returns 0 if missing."""
    if pd.isna(value):
        return 0
    match = re.search(r"\d+(\.\d+)?", str(value))
    return float(match.group()) if match else 0


def clean_date(value):
    """Convert CSV date to YYYY-MM-DD. Returns None if invalid."""
    try:
        return pd.to_datetime(value, errors="coerce").strftime("%Y-%m-%d")
    except:
        return None


# ===============================
# FILE PATHS
# ===============================
BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"

CASE_CSV = DATA_DIR / "Cases.csv"
INVOICE_CSV = DATA_DIR / "Invoices.csv"


# ===============================
# ORACLE CONNECTION
# ===============================
def get_connection():
    oracledb.init_oracle_client(
        lib_dir=r"C:\Users\Lenovo\Downloads\oracle\instantclient-basic-windows.x64-23.9.0.25.07\instantclient_23_9"
    )
    return oracledb.connect(
        user="system",
        password="fast",
        dsn="localhost/xe"
    )


# ===============================
# LOAD CSV
# ===============================
def load_csv(path):
    if not path.exists():
        print(f"FILE NOT FOUND: {path}")
        return pd.DataFrame()

    try:
        df = pd.read_csv(path)
        df.columns = df.columns.str.strip()
        print(f"Loaded {len(df)} rows from {path.name}")
        return df
    except Exception as e:
        print(f"Error loading {path.name}: {e}")
        return pd.DataFrame()


df_cases = load_csv(CASE_CSV)
df_invoices = load_csv(INVOICE_CSV)


# ===============================
# INSERT CASEFILE
# ===============================
def import_cases(conn, df):
    if df.empty:
        print("No case data to import.")
        return

    cursor = conn.cursor()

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
                row.get("Title", ""),
                row.get("Description", ""),
                row.get("Status", ""),

                clean_date(row.get("FiledDate")),
                clean_date(row.get("ClosedDate")),

                int(row.get("ClientID", 0)),
                int(row.get("LawyerID", 0)),
                int(row.get("CourtID", 0)) if not pd.isna(row.get("CourtID")) else None
            ))

        except oracledb.IntegrityError:
            print(f"Case already exists: ID={row.get('CaseID')}")
        except Exception as e:
            print("Case insert error:", e)

    cursor.close()
    print("Case import complete.")


# ===============================
# INSERT INVOICE
# ===============================
def import_invoices(conn, df):
    if df.empty:
        print("No invoice data to import.")
        return

    cursor = conn.cursor()

    for _, row in df.iterrows():

        clean_amount = extract_number(row.get("Amount", 0))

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
                clean_amount,

                clean_date(row.get("IssueDate")),
                clean_date(row.get("DueDate")),
                row.get("Status", "")
            ))

        except oracledb.IntegrityError:
            print(f"Invoice already exists: ID={row.get('InvoiceID')}")
        except Exception as e:
            print("Invoice insert error:", e)

    cursor.close()
    print("Invoice import complete.")


# ===============================
# MAIN EXECUTION
# ===============================
def run_import():
    try:
        conn = get_connection()
        print("Connected to Oracle DB.\n")

        import_cases(conn, df_cases)
        import_invoices(conn, df_invoices)

        conn.commit()
        conn.close()

        print("\n✅ IMPORT COMPLETE — Cases & Invoices inserted successfully.")

    except Exception as e:
        print("IMPORT FAILED:", e)


if __name__ == "__main__":
    run_import()
