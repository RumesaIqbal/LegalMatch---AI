# create_tables.py
import oracledb
import pandas as pd
from pathlib import Path

# Initialize thick mode (needs Instant Client installed)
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

# ---------------- TABLES ----------------
TABLES = {
    "ADMIN": """
        CREATE TABLE ADMIN (
            AdminID NUMBER PRIMARY KEY,
            Name VARCHAR2(100),
            Email VARCHAR2(100) UNIQUE,
            Password VARCHAR2(100),
            Role VARCHAR2(50)
        )
    """,
    "CLIENT": """
        CREATE TABLE CLIENT (
            ClientID NUMBER PRIMARY KEY,
            Name VARCHAR2(100),
            Email VARCHAR2(100) UNIQUE,
            Password VARCHAR2(100),
            Phone VARCHAR2(20),
            Address VARCHAR2(200),
            DateJoined DATE DEFAULT SYSDATE
        )
    """,
    "LAWYER": """
        CREATE TABLE LAWYER (
            LawyerID NUMBER PRIMARY KEY,
            Name VARCHAR2(100),
            Specialization VARCHAR2(100),
            City VARCHAR2(50),
            RatingScore NUMBER(3,2),
            Experience NUMBER(3),
            Education VARCHAR2(200),
            Languages VARCHAR2(100),
            Description VARCHAR2(500),
            HourlyRate NUMBER(10,2),
            CasesHandled NUMBER(5),
            SuccessRate NUMBER(5,2),
            Email VARCHAR2(100) UNIQUE,
            Phone VARCHAR2(20),
            Address VARCHAR2(200),
            Availability VARCHAR2(50),
            Password VARCHAR2(100)
        )
    """
}

def get_connection():
    """Return a new Oracle connection"""
    return oracledb.connect(
        user="system",
        password="fast",
        dsn="localhost/xe"
    )

def recreate_tables():
    conn = get_connection()
    cursor = conn.cursor()

    # Drop tables if exist (reverse order due to FK)
    for table_name in ["LAWYER", "CLIENT", "ADMIN"]:
        try:
            cursor.execute(f"DROP TABLE {table_name} CASCADE CONSTRAINTS")
            print(f"Dropped table {table_name}")
        except oracledb.DatabaseError:
            print(f"Table {table_name} does not exist, skipping drop")

    # Create tables
    for table_name, ddl in TABLES.items():
        cursor.execute(ddl)
        print(f"Created table: {table_name}")

    conn.commit()
    cursor.close()
    conn.close()
    print("All tables are ready!")

def safe_int(value, default=0):
    """Convert strings like '5 years' to int"""
    try:
        return int(''.join(filter(str.isdigit, str(value))) or default)
    except Exception:
        return default

def safe_float(value, default=0.0):
    """Convert strings to float safely"""
    try:
        # Remove any non-numeric characters except dot
        s = ''.join(c for c in str(value) if c.isdigit() or c=='.')
        return float(s or default)
    except Exception:
        return default

def load_sample_data_from_csv():
    BASE_DIR = Path(__file__).parent
    DATA_DIR = BASE_DIR / "data"

    LAWYERS_CSV = DATA_DIR / "Lawyers.csv"
    CLIENTS_CSV = DATA_DIR / "Clients.csv"
    ADMIN_CSV = DATA_DIR / "Admin.csv"

    conn = get_connection()
    cursor = conn.cursor()

    # ------------------- Load Lawyers -------------------
    if LAWYERS_CSV.exists():
        df_lawyers = pd.read_csv(LAWYERS_CSV)
        df_lawyers.columns = df_lawyers.columns.str.strip()

        for _, lawyer in df_lawyers.iterrows():
            try:
                experience = safe_int(lawyer.get('Experience', 5))
                rating = safe_float(lawyer.get('RatingScore', 3.5))
                hourly = safe_float(lawyer.get('HourlyRate', 100))
                cases = safe_int(lawyer.get('CasesHandled', 50))
                success = safe_float(lawyer.get('SuccessRate', 75))

                cursor.execute("""
                    INSERT INTO LAWYER (LawyerID, Name, Specialization, City, RatingScore, Experience, 
                                      Education, Languages, Description, HourlyRate, CasesHandled, 
                                      SuccessRate, Email, Phone, Address, Availability, Password)
                    VALUES (:1, :2, :3, :4, :5, :6, :7, :8, :9, :10, :11, :12, :13, :14, :15, :16, :17)
                """, (
                    safe_int(lawyer.get('LawyerID', 0)),
                    lawyer.get('Name', ''),
                    lawyer.get('Specialization', 'General'),
                    lawyer.get('City', 'Unknown'),
                    rating,
                    experience,
                    lawyer.get('Education', ''),
                    lawyer.get('Languages', 'English'),
                    lawyer.get('Description', ''),
                    hourly,
                    cases,
                    success,
                    lawyer.get('Email', f"lawyer{lawyer.get('LawyerID', 0)}@example.com"),
                    lawyer.get('Phone', ''),
                    lawyer.get('Address', ''),
                    lawyer.get('Availability', 'Available'),
                    'password'  # Default password
                ))
            except Exception as e:
                print(f"Error inserting lawyer {lawyer.get('LawyerID')}: {e}")

        print(f"Loaded {len(df_lawyers)} lawyers from CSV")

    # ------------------- Load Clients -------------------
    if CLIENTS_CSV.exists():
        df_clients = pd.read_csv(CLIENTS_CSV)
        df_clients.columns = df_clients.columns.str.strip()

        for _, client in df_clients.iterrows():
            try:
                cursor.execute("""
                    INSERT INTO CLIENT (ClientID, Name, Email, Password, Phone, Address)
                    VALUES (:1, :2, :3, :4, :5, :6)
                """, (
                    safe_int(client.get('ClientID', 0)),
                    client.get('Name', ''),
                    client.get('Email', f"client{client.get('ClientID', 0)}@example.com"),
                    'password',
                    client.get('Phone', ''),
                    client.get('Address', '')
                ))
            except Exception as e:
                print(f"Error inserting client {client.get('ClientID')}: {e}")

        print(f"Loaded {len(df_clients)} clients from CSV")

    # ------------------- Load Admin -------------------
    if ADMIN_CSV.exists():
        df_admin = pd.read_csv(ADMIN_CSV)
        df_admin.columns = df_admin.columns.str.strip()

        for _, admin in df_admin.iterrows():
            try:
                cursor.execute("""
                    INSERT INTO ADMIN (AdminID, Name, Email, Password, Role)
                    VALUES (:1, :2, :3, :4, :5)
                """, (
                    safe_int(admin.get('AdminID', 0)),
                    admin.get('Name', ''),
                    admin.get('Email', f"admin{admin.get('AdminID', 0)}@example.com"),
                    'password',
                    admin.get('Role', 'Administrator')
                ))
            except Exception as e:
                print(f"Error inserting admin {admin.get('AdminID')}: {e}")

        print(f"Loaded {len(df_admin)} admin users from CSV")

    # ------------------- Default demo data -------------------
    if not LAWYERS_CSV.exists():
        cursor.execute("""
            INSERT INTO LAWYER (LawyerID, Name, Specialization, City, RatingScore, Experience, 
                              Education, Languages, Description, HourlyRate, CasesHandled, 
                              SuccessRate, Email, Phone, Address, Availability, Password)
            VALUES (1, 'Sarah Johnson', 'Criminal Law', 'Karachi', 4.8, 10, 'Harvard Law School', 
                   'English, Urdu', 'Experienced criminal defense attorney', 300, 150, 85.5, 
                   'sarah.johnson@example.com', '555-0101', '456 Park Ave', 'Available', 'password')
        """)

    if not CLIENTS_CSV.exists():
        cursor.execute("""
            INSERT INTO CLIENT (ClientID, Name, Email, Password, Phone, Address)
            VALUES (1, 'John Doe', 'client@example.com', 'password', '123-456-7890', '123 Main St')
        """)

    if not ADMIN_CSV.exists():
        cursor.execute("""
            INSERT INTO ADMIN (AdminID, Name, Email, Password, Role)
            VALUES (1, 'Admin User', 'admin@example.com', 'password', 'System Administrator')
        """)

    conn.commit()
    cursor.close()
    conn.close()
    print("Sample data loaded successfully!")

if __name__ == "__main__":
    recreate_tables()
    load_sample_data_from_csv()
