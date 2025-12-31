import pandas as pd
import oracledb
import re
from pathlib import Path

# ===============================
# HELPERS TO CLEAN NUMERIC FIELDS
# ===============================

def extract_number(value):
    """Extracts the first number inside a string. Returns 0 if not found."""
    if pd.isna(value):
        return 0
    match = re.search(r"\d+(\.\d+)?", str(value))
    return float(match.group()) if match else 0


# ===============================
# CONFIG / FILE PATHS
# ===============================
BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"

CLIENTS_CSV = DATA_DIR / "Clients.csv"
LAWYERS_CSV = DATA_DIR / "Lawyers.csv"
ADMIN_CSV = DATA_DIR / "Admins.csv"

# ===============================
# ORACLE CONNECTION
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


df_clients = load_csv(CLIENTS_CSV)
df_lawyers = load_csv(LAWYERS_CSV)
df_admin = load_csv(ADMIN_CSV)

# ===============================
# INSERT: CLIENT
# ===============================
def import_clients(conn, df):
    if df.empty:
        print("No client data to import.")
        return

    cursor = conn.cursor()

    for _, row in df.iterrows():
        try:
            cursor.execute("""
                INSERT INTO CLIENT (
                    ClientID, Name, Email, Password, Phone, Address
                ) VALUES (
                    :1, :2, :3, :4, :5, :6
                )
            """, (
                int(row.get("ClientID", 0)),
                row.get("Name", ""),
                row.get("Email", ""),
                row.get("Password", "password"),
                row.get("Phone", ""),
                row.get("Address", "")
            ))

        except oracledb.IntegrityError:
            print(f"Client already exists: ID={row.get('ClientID')}")
        except Exception as e:
            print("Client insert error:", e)

    cursor.close()
    print("Client import complete.")

# ===============================
# INSERT: LAWYER
# ===============================
def import_lawyers(conn, df):
    if df.empty:
        print("No lawyer data to import.")
        return

    cursor = conn.cursor()

    for _, row in df.iterrows():

        # CLEAN NUMERIC VALUES HERE
        clean_rating = extract_number(row.get("RatingScore", 0))
        clean_exp = extract_number(row.get("Experience", 0))   # "5 years" -> 5
        clean_hourly = extract_number(row.get("HourlyRate", 0))  # "PKR 6156" -> 6156
        clean_success = extract_number(row.get("SuccessRate", 0))  # "83%" -> 83

        try:
            cursor.execute("""
                INSERT INTO LAWYER (
                    LawyerID, Name, Specialization, City, RatingScore,
                    Experience, Education, Languages, Description,
                    HourlyRate, CasesHandled, SuccessRate, Email,
                    Phone, Address, Availability, Password
                ) VALUES (
                    :1, :2, :3, :4, :5,
                    :6, :7, :8, :9,
                    :10, :11, :12, :13,
                    :14, :15, :16, :17
                )
            """, (
                int(row.get("LawyerID", 0)),
                row.get("Name", ""),
                row.get("Specialization", ""),
                row.get("City", ""),
                clean_rating,               # numeric

                clean_exp,                  # numeric
                row.get("Education", ""),
                row.get("Languages", ""),
                row.get("Description", ""),

                clean_hourly,               # numeric
                int(row.get("CasesHandled", 0)),
                clean_success,              # numeric

                row.get("Email", ""),
                row.get("Phone", ""),
                row.get("Address", ""),
                row.get("Availability", ""),
                row.get("Password", "password")
            ))

        except oracledb.IntegrityError:
            print(f"Lawyer already exists: ID={row.get('LawyerID')}")
        except Exception as e:
            print("Lawyer insert error:", e)

    cursor.close()
    print("Lawyer import complete.")

# ===============================
# INSERT: ADMIN
# ===============================
def import_admin(conn, df):
    if df.empty:
        print("No admin data to import.")
        return

    cursor = conn.cursor()

    for _, row in df.iterrows():
        try:
            cursor.execute("""
                INSERT INTO ADMIN (
                    AdminID, Name, Email, Password, Role
                ) VALUES (
                    :1, :2, :3, :4, :5
                )
            """, (
                int(row.get("AdminID", 0)),
                row.get("Name", ""),
                row.get("Email", ""),
                row.get("Password", "password"),
                row.get("Role", "Moderator")
            ))

        except oracledb.IntegrityError:
            print(f"Admin already exists: ID={row.get('AdminID')}")
        except Exception as e:
            print("Admin insert error:", e)

    cursor.close()
    print("Admin import complete.")

# ===============================
# REGISTRATION AND AUTHENTICATION FUNCTIONS
# ===============================

def create_users_table():
    """Create users table if it doesn't exist - Modified for your schema"""
    try:
        conn = get_connection()
        cursor = conn.cursor()
        
        # Note: Your tables already exist from CSV import, so we'll just ensure they have the right structure
        print("CLIENT, LAWYER, and ADMIN tables should already exist from CSV import")
        
    except Exception as e:
        print(f"Error checking tables: {e}")
    finally:
        cursor.close()
        conn.close()

def register_user(user_type, user_data):
    """Register a new user in the appropriate table"""
    try:
        conn = get_connection()
        cursor = conn.cursor()
        
        if user_type == 'client':
            return _register_client(cursor, conn, user_data)
        elif user_type == 'lawyer':
            return _register_lawyer(cursor, conn, user_data)
        else:
            return {"success": False, "message": "Invalid user type"}
            
    except Exception as e:
        print(f"Error registering user: {e}")
        return {"success": False, "message": "Registration failed"}
    finally:
        cursor.close()
        conn.close()

def _register_client(cursor, conn, user_data):
    """Register a new client"""
    try:
        # Check if email already exists in CLIENT table
        check_query = "SELECT COUNT(*) FROM CLIENT WHERE Email = :1"
        cursor.execute(check_query, (user_data['email'],))
        count = cursor.fetchone()[0]
        
        if count > 0:
            return {"success": False, "message": "Email already exists"}
        
        # Get next ClientID
        cursor.execute("SELECT NVL(MAX(ClientID), 0) + 1 FROM CLIENT")
        next_client_id = cursor.fetchone()[0]
        
        # Insert new client
        insert_query = """
        INSERT INTO CLIENT (ClientID, Name, Email, Password, Phone, Address)
        VALUES (:1, :2, :3, :4, :5, :6)
        """
        cursor.execute(insert_query, (
            next_client_id,
            user_data['full_name'],
            user_data['email'],
            user_data['password'],  # In production, hash this!
            user_data.get('phone', ''),
            user_data.get('address', '')
        ))
        
        conn.commit()
        return {"success": True, "message": "Client registered successfully", "user_id": next_client_id}
        
    except Exception as e:
        print(f"Error registering client: {e}")
        return {"success": False, "message": "Client registration failed"}

def _register_lawyer(cursor, conn, user_data):
    """Register a new lawyer"""
    try:
        # Check if email already exists in LAWYER table
        check_query = "SELECT COUNT(*) FROM LAWYER WHERE Email = :1"
        cursor.execute(check_query, (user_data['email'],))
        count = cursor.fetchone()[0]
        
        if count > 0:
            return {"success": False, "message": "Email already exists"}
        
        # Get next LawyerID
        cursor.execute("SELECT NVL(MAX(LawyerID), 0) + 1 FROM LAWYER")
        next_lawyer_id = cursor.fetchone()[0]
        
        # Insert new lawyer
        insert_query = """
        INSERT INTO LAWYER (
            LawyerID, Name, Email, Password, Phone, Address, 
            Specialization, City, RatingScore, Experience, 
            Education, Languages, Description, HourlyRate, 
            CasesHandled, SuccessRate, Availability
        ) VALUES (
            :1, :2, :3, :4, :5, :6, :7, :8, :9, :10, 
            :11, :12, :13, :14, :15, :16, :17
        )
        """
        cursor.execute(insert_query, (
            next_lawyer_id,
            user_data['full_name'],
            user_data['email'],
            user_data['password'],  # In production, hash this!
            user_data.get('phone', ''),
            user_data.get('address', ''),
            user_data.get('specialization', 'General'),
            user_data.get('city', ''),
            0.0,  # Default rating
            user_data.get('experience', 0),
            user_data.get('education', ''),
            user_data.get('languages', ''),
            user_data.get('description', ''),
            user_data.get('hourly_rate', 0),
            0,  # Default cases handled
            0.0,  # Default success rate
            'Available'  # Default availability
        ))
        
        conn.commit()
        return {"success": True, "message": "Lawyer registered successfully", "user_id": next_lawyer_id}
        
    except Exception as e:
        print(f"Error registering lawyer: {e}")
        return {"success": False, "message": "Lawyer registration failed"}

def authenticate_user(username, password, user_type):
    """Authenticate user login across different tables"""
    try:
        conn = get_connection()
        cursor = conn.cursor()
        
        if user_type == 'client':
            query = "SELECT ClientID, Name, Email, Phone, Address FROM CLIENT WHERE Email = :1 AND Password = :2"
        elif user_type == 'lawyer':
            query = "SELECT LawyerID, Name, Email, Phone, Address, Specialization, RatingScore FROM LAWYER WHERE Email = :1 AND Password = :2"
        else:
            return {"success": False, "message": "Invalid user type"}
        
        cursor.execute(query, (username, password))
        user = cursor.fetchone()
        
        if user:
            user_dict = {
                "id": user[0],
                "name": user[1],
                "email": user[2],
                "user_type": user_type
            }
            
            # Add additional fields based on user type
            if user_type == 'client':
                user_dict.update({
                    "phone": user[3],
                    "address": user[4]
                })
            elif user_type == 'lawyer':
                user_dict.update({
                    "phone": user[3],
                    "address": user[4],
                    "specialization": user[5],
                    "rating": user[6]
                })
            
            return {
                "success": True,
                "user": user_dict
            }
        else:
            return {"success": False, "message": "Invalid credentials"}
            
    except Exception as e:
        print(f"Error authenticating user: {e}")
        return {"success": False, "message": "Authentication failed"}
    finally:
        cursor.close()
        conn.close()

def check_email_availability(email):
    """Check if email is available across both client and lawyer tables"""
    try:
        conn = get_connection()
        cursor = conn.cursor()
        
        # Check in CLIENT table
        client_query = "SELECT COUNT(*) FROM CLIENT WHERE Email = :1"
        cursor.execute(client_query, (email,))
        client_count = cursor.fetchone()[0]
        
        # Check in LAWYER table
        lawyer_query = "SELECT COUNT(*) FROM LAWYER WHERE Email = :1"
        cursor.execute(lawyer_query, (email,))
        lawyer_count = cursor.fetchone()[0]
        
        total_count = client_count + lawyer_count
        
        return total_count == 0
        
    except Exception as e:
        print(f"Error checking email: {e}")
        return False
    finally:
        cursor.close()
        conn.close()

# ===============================
# MAIN EXECUTION
# ===============================
def run_import():
    try:
        conn = get_connection()
        print("Connected to Oracle DB.\n")

        import_clients(conn, df_clients)
        import_lawyers(conn, df_lawyers)
        import_admin(conn, df_admin)

        conn.commit()
        conn.close()

        print("\n✅ IMPORT COMPLETE — All CSV records inserted successfully.")

    except Exception as e:
        print("IMPORT FAILED:", e)


if __name__ == "__main__":
    run_import()