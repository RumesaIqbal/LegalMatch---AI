# backend/create_legal_tables.py
import oracledb
from pathlib import Path

# Initialize thick mode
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

def create_legal_tables():
    conn = get_connection()
    cursor = conn.cursor()

    # Drop tables if exist (reverse order due to FK)
    legal_tables = [
        "SUCCESS_FACTORS", "LEGAL_PROCEDURES", "DOCUMENT_CHECKLISTS", 
        "PRECEDENT_CASES", "LEGAL_KEYWORDS", "LEGAL_ACTS", "LEGAL_AREAS"
    ]
    
    for table_name in legal_tables:
        try:
            cursor.execute(f"DROP TABLE {table_name} CASCADE CONSTRAINTS")
            print(f"Dropped table {table_name}")
        except oracledb.DatabaseError:
            print(f"Table {table_name} does not exist, skipping drop")

    # Create Legal Areas Table
    cursor.execute('''
        CREATE TABLE LEGAL_AREAS (
            AREA_ID NUMBER PRIMARY KEY,
            AREA_NAME VARCHAR2(100) NOT NULL UNIQUE,
            DESCRIPTION VARCHAR2(500),
            TYPICAL_DURATION VARCHAR2(100),
            CREATED_AT DATE DEFAULT SYSDATE
        )
    ''')

    # Create Legal Acts Table
    cursor.execute('''
        CREATE TABLE LEGAL_ACTS (
            ACT_ID NUMBER PRIMARY KEY,
            ACT_NAME VARCHAR2(200) NOT NULL,
            YEAR NUMBER,
            JURISDICTION VARCHAR2(100) DEFAULT 'Pakistan',
            DESCRIPTION VARCHAR2(500),
            AREA_ID NUMBER,
            CREATED_AT DATE DEFAULT SYSDATE,
            FOREIGN KEY (AREA_ID) REFERENCES LEGAL_AREAS (AREA_ID)
        )
    ''')

    # Create Legal Keywords Table
    cursor.execute('''
        CREATE TABLE LEGAL_KEYWORDS (
            KEYWORD_ID NUMBER PRIMARY KEY,
            KEYWORD VARCHAR2(100) NOT NULL,
            AREA_ID NUMBER,
            WEIGHT NUMBER(3,2) DEFAULT 1.0,
            CREATED_AT DATE DEFAULT SYSDATE,
            FOREIGN KEY (AREA_ID) REFERENCES LEGAL_AREAS (AREA_ID)
        )
    ''')

    # Create Precedent Cases Table
    cursor.execute('''
        CREATE TABLE PRECEDENT_CASES (
            CASE_ID NUMBER PRIMARY KEY,
            TITLE VARCHAR2(300) NOT NULL,
            YEAR NUMBER,
            COURT VARCHAR2(200),
            CATEGORY VARCHAR2(100),
            KEY_POINTS CLOB,
            CITATION VARCHAR2(100),
            RELEVANCE_SCORE NUMBER DEFAULT 0,
            TAGS VARCHAR2(300),
            CREATED_AT DATE DEFAULT SYSDATE
        )
    ''')

    # Create Document Checklists Table
    cursor.execute('''
        CREATE TABLE DOCUMENT_CHECKLISTS (
            CHECKLIST_ID NUMBER PRIMARY KEY,
            CASE_TYPE VARCHAR2(100) NOT NULL,
            DOCUMENT_NAME VARCHAR2(200) NOT NULL,
            IS_MANDATORY NUMBER(1) DEFAULT 1,
            DESCRIPTION VARCHAR2(500),
            PRIORITY NUMBER DEFAULT 1,
            CREATED_AT DATE DEFAULT SYSDATE
        )
    ''')

    # Create Legal Procedures Table
    cursor.execute('''
        CREATE TABLE LEGAL_PROCEDURES (
            PROCEDURE_ID NUMBER PRIMARY KEY,
            PROCEDURE_TYPE VARCHAR2(100) NOT NULL,
            STEP_NUMBER NUMBER,
            STEP_DESCRIPTION VARCHAR2(500),
            TIMELINE VARCHAR2(100),
            COURT_FEES VARCHAR2(200),
            COURT_JURISDICTION VARCHAR2(200),
            CREATED_AT DATE DEFAULT SYSDATE
        )
    ''')

    # Create Success Factors Table
    cursor.execute('''
        CREATE TABLE SUCCESS_FACTORS (
            FACTOR_ID NUMBER PRIMARY KEY,
            AREA_ID NUMBER,
            FACTOR_DESCRIPTION VARCHAR2(500) NOT NULL,
            IMPORTANCE_LEVEL NUMBER DEFAULT 1,
            CREATED_AT DATE DEFAULT SYSDATE,
            FOREIGN KEY (AREA_ID) REFERENCES LEGAL_AREAS (AREA_ID)
        )
    ''')

    conn.commit()
    cursor.close()
    conn.close()
    print("Legal tables created successfully!")

if __name__ == "__main__":
    create_legal_tables()