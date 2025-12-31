# backend/insert_legal_data.py
import oracledb
from datetime import datetime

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


def insert_legal_data():
    conn = get_connection()
    cursor = conn.cursor()

    # Check if data already exists
    cursor.execute("SELECT COUNT(*) FROM LEGAL_AREAS")
    existing_count = cursor.fetchone()[0]
    
    if existing_count > 0:
        response = input(f"Found {existing_count} existing legal records. Delete and replace? (y/n): ")
        if response.lower() != 'y':
            print("Operation cancelled.")
            return
    
    # Proceed with cleanup and insertion
    print("Cleaning up existing legal data...")
    
    tables_to_clean = [
        'SUCCESS_FACTORS',
        'LEGAL_PROCEDURES', 
        'DOCUMENT_CHECKLISTS',
        'PRECEDENT_CASES',
        'LEGAL_KEYWORDS',
        'LEGAL_ACTS',
        'LEGAL_AREAS'
    ]
    
    for table in tables_to_clean:
        try:
            cursor.execute(f"DELETE FROM {table}")
            print(f"✓ Cleared {table}")
        except Exception as e:
            print(f"⚠ Could not clear {table}: {e}")
    
    conn.commit()
    print("Cleanup completed successfully!")

    # Insert Legal Areas - Expanded with more categories
    legal_areas = [
        (1, 'Family Law', 'Deals with marriage, divorce, custody, and family matters', '6-24 months'),
        (2, 'Criminal Law', 'Deals with crimes, offenses, and criminal procedures', '1-5 years'),
        (3, 'Property Law', 'Deals with real estate, land, and property disputes', '3-18 months'),
        (4, 'Commercial Law', 'Deals with business, contracts, and corporate matters', '1-6 months'),
        (5, 'Constitutional Law', 'Deals with constitutional rights and writ jurisdictions', '1-3 years'),
        (6, 'Labor Law', 'Deals with employment, workers rights, and labor disputes', '3-12 months'),
        (7, 'Tax Law', 'Deals with taxation, FBR matters, and revenue cases', '6-24 months'),
        (8, 'Intellectual Property', 'Deals with patents, trademarks, and copyrights', '6-18 months'),
        (9, 'Banking Law', 'Deals with banking disputes, loans, and financial matters', '3-12 months'),
        (10, 'Immigration Law', 'Deals with visas, citizenship, and immigration matters', '2-8 months'),
        (11, 'Environmental Law', 'Deals with environmental protection and regulations', '1-2 years'),
        (12, 'Cyber Law', 'Deals with cyber crimes, digital rights, and internet laws', '6-18 months')
    ]
    
    cursor.executemany(
        'INSERT INTO LEGAL_AREAS (AREA_ID, AREA_NAME, DESCRIPTION, TYPICAL_DURATION) VALUES (:1, :2, :3, :4)',
        legal_areas
    )

    # Insert Legal Acts - Expanded with more legislation
    legal_acts = [
        # Family Law Acts
        (1, 'Muslim Family Laws Ordinance', 1961, 'Pakistan', 'Governs Muslim family matters in Pakistan', 1),
        (2, 'Dissolution of Muslim Marriages Act', 1939, 'Pakistan', 'Provides grounds for dissolution of Muslim marriages', 1),
        (3, 'Guardian and Wards Act', 1890, 'Pakistan', 'Deals with guardianship of minors', 1),
        (4, 'West Pakistan Family Courts Act', 1964, 'Pakistan', 'Establishes family courts and their jurisdiction', 1),
        (5, 'Child Marriage Restraint Act', 1929, 'Pakistan', 'Restricts child marriages', 1),
        
        # Criminal Law Acts
        (6, 'Pakistan Penal Code', 1860, 'Pakistan', 'Main criminal code of Pakistan', 2),
        (7, 'Code of Criminal Procedure', 1898, 'Pakistan', 'Governs criminal procedures in Pakistan', 2),
        (8, 'Qanun-e-Shahadat Order', 1984, 'Pakistan', 'Law of evidence in Pakistan', 2),
        (9, 'Anti-Terrorism Act', 1997, 'Pakistan', 'Deals with terrorism-related offenses', 2),
        (10, 'Narcotic Substances Act', 1997, 'Pakistan', 'Controls narcotic drugs and psychotropic substances', 2),
        
        # Property Law Acts
        (11, 'Transfer of Property Act', 1882, 'Pakistan', 'Governs transfer of property in Pakistan', 3),
        (12, 'Registration Act', 1908, 'Pakistan', 'Deals with registration of documents', 3),
        (13, 'Land Revenue Act', 1967, 'Pakistan', 'Governs land revenue and records', 3),
        (14, 'Specific Relief Act', 1877, 'Pakistan', 'Provides for specific relief in civil cases', 3),
        (15, 'Easements Act', 1882, 'Pakistan', 'Deals with rights of way and easements', 3),
        
        # Commercial Law Acts
        (16, 'Companies Act', 2017, 'Pakistan', 'Governs incorporation and regulation of companies', 4),
        (17, 'Contract Act', 1872, 'Pakistan', 'Governs contracts in Pakistan', 4),
        (18, 'Partnership Act', 1932, 'Pakistan', 'Regulates partnerships in Pakistan', 4),
        (19, 'Sale of Goods Act', 1930, 'Pakistan', 'Governs sale and purchase of goods', 4),
        (20, 'Arbitration Act', 1940, 'Pakistan', 'Provides for arbitration of disputes', 4),
        
        # Constitutional Law Acts
        (21, 'Constitution of Pakistan', 1973, 'Pakistan', 'Supreme law of Pakistan', 5),
        (22, 'High Courts Order', 1973, 'Pakistan', 'Establishes high courts and their jurisdiction', 5),
        
        # Labor Law Acts
        (23, 'Industrial Relations Act', 2012, 'Pakistan', 'Regulates industrial relations and trade unions', 6),
        (24, 'Factories Act', 1934, 'Pakistan', 'Regulates health, safety and welfare in factories', 6),
        (25, 'Workmen Compensation Act', 1923, 'Pakistan', 'Provides compensation to workmen for injuries', 6),
        
        # Tax Law Acts
        (26, 'Income Tax Ordinance', 2001, 'Pakistan', 'Governs income tax in Pakistan', 7),
        (27, 'Sales Tax Act', 1990, 'Pakistan', 'Regulates sales tax on goods and services', 7),
        
        # Intellectual Property Acts
        (28, 'Copyright Ordinance', 1962, 'Pakistan', 'Protects literary and artistic works', 8),
        (29, 'Trade Marks Ordinance', 2001, 'Pakistan', 'Regulates registration of trademarks', 8),
        (30, 'Patents Ordinance', 2000, 'Pakistan', 'Governs patent protection', 8),
        
        # Banking Law Acts
        (31, 'Negotiable Instruments Act', 1881, 'Pakistan', 'Governs promissory notes and cheques', 9),
        (32, 'State Bank of Pakistan Act', 1956, 'Pakistan', 'Establishes central bank of Pakistan', 9),
        
        # Cyber Law Acts
        (33, 'Prevention of Electronic Crimes Act', 2016, 'Pakistan', 'Deals with cyber crimes and electronic offenses', 12)
    ]
    
    cursor.executemany(
        'INSERT INTO LEGAL_ACTS (ACT_ID, ACT_NAME, YEAR, JURISDICTION, DESCRIPTION, AREA_ID) VALUES (:1, :2, :3, :4, :5, :6)',
        legal_acts
    )

    # Insert Legal Keywords - Expanded with more keywords
    legal_keywords = [
        # Family Law Keywords
        (1, 'divorce', 1, 1.0), (2, 'talaq', 1, 1.0), (3, 'khula', 1, 1.0), 
        (4, 'nikah', 1, 1.0), (5, 'marriage', 1, 1.0), (6, 'maintenance', 1, 0.9),
        (7, 'dower', 1, 0.8), (8, 'mehr', 1, 0.8), (9, 'child custody', 1, 0.9),
        (10, 'hizanat', 1, 0.9), (11, 'guardianship', 1, 0.8), (12, 'inheritance', 1, 0.7),
        (13, 'succession', 1, 0.7), (14, 'adoption', 1, 0.6), (15, 'paternity', 1, 0.6),
        
        # Criminal Law Keywords
        (16, 'bail', 2, 1.0), (17, 'fir', 2, 1.0), (18, 'arrest', 2, 0.9),
        (19, 'offense', 2, 0.9), (20, 'crime', 2, 0.9), (21, 'qisas', 2, 0.8),
        (22, 'diyat', 2, 0.8), (23, 'trial', 2, 0.8), (24, 'investigation', 2, 0.7),
        (25, 'murder', 2, 0.9), (26, 'theft', 2, 0.8), (27, 'fraud', 2, 0.8),
        (28, 'assault', 2, 0.7), (29, 'harassment', 2, 0.7),
        
        # Property Law Keywords
        (30, 'property', 3, 1.0), (31, 'land', 3, 1.0), (32, 'real estate', 3, 0.9),
        (33, 'title', 3, 0.9), (34, 'ownership', 3, 0.9), (35, 'possession', 3, 0.8),
        (36, 'lease', 3, 0.8), (37, 'transfer', 3, 0.8), (38, 'mutation', 3, 0.7),
        (39, 'mortgage', 3, 0.7), (40, 'easement', 3, 0.6), (41, 'encroachment', 3, 0.7),
        
        # Commercial Law Keywords
        (42, 'contract', 4, 1.0), (43, 'agreement', 4, 1.0), (44, 'company', 4, 0.9),
        (45, 'incorporation', 4, 0.8), (46, 'merger', 4, 0.7), (47, 'acquisition', 4, 0.7),
        (48, 'business', 4, 0.8), (49, 'compliance', 4, 0.7), (50, 'partnership', 4, 0.8),
        (51, 'arbitration', 4, 0.7), (52, 'mediation', 4, 0.6),
        
        # Constitutional Law Keywords
        (53, 'fundamental rights', 5, 1.0), (54, 'constitution', 5, 1.0), 
        (55, 'writ', 5, 0.9), (56, 'jurisdiction', 5, 0.8), (57, 'federal', 5, 0.7),
        (58, 'provincial', 5, 0.7), (59, 'judicial review', 5, 0.8),
        
        # Labor Law Keywords
        (60, 'employment', 6, 1.0), (61, 'worker', 6, 1.0), (62, 'salary', 6, 0.9),
        (63, 'termination', 6, 0.9), (64, 'union', 6, 0.8), (65, 'strike', 6, 0.7),
        (66, 'compensation', 6, 0.8), (67, 'pension', 6, 0.7),
        
        # Tax Law Keywords
        (68, 'tax', 7, 1.0), (69, 'fbr', 7, 0.9), (70, 'income', 7, 0.9),
        (71, 'sales tax', 7, 0.8), (72, 'assessment', 7, 0.8), (73, 'appeal', 7, 0.7),
        
        # Intellectual Property Keywords
        (74, 'trademark', 8, 1.0), (75, 'copyright', 8, 1.0), (76, 'patent', 8, 0.9),
        (77, 'intellectual property', 8, 0.9), (78, 'infringement', 8, 0.8),
        
        # Banking Law Keywords
        (79, 'bank', 9, 1.0), (80, 'loan', 9, 0.9), (81, 'cheque', 9, 0.9),
        (82, 'default', 9, 0.8), (83, 'recovery', 9, 0.8),
        
        # Immigration Law Keywords
        (84, 'visa', 10, 1.0), (85, 'passport', 10, 0.9), (86, 'citizenship', 10, 0.8),
        (87, 'immigration', 10, 0.9), (88, 'deportation', 10, 0.7),
        
        # Environmental Law Keywords
        (89, 'environment', 11, 1.0), (90, 'pollution', 11, 0.9), (91, 'conservation', 11, 0.8),
        
        # Cyber Law Keywords
        (92, 'cyber crime', 12, 1.0), (93, 'digital', 12, 0.9), (94, 'internet', 12, 0.8),
        (95, 'hacking', 12, 0.8), (96, 'data protection', 12, 0.7)
    ]
    
    cursor.executemany(
        'INSERT INTO LEGAL_KEYWORDS (KEYWORD_ID, KEYWORD, AREA_ID, WEIGHT) VALUES (:1, :2, :3, :4)',
        legal_keywords
    )

    # Insert Precedent Cases - Expanded with more landmark cases
    precedent_cases = [
        # Family Law Cases
        (1, 'Khurshid Bibi vs. Muhammad Amin', 1967, 'Supreme Court of Pakistan', 'Family Law', 
         'Established grounds for Khula in Pakistani law|Wife can seek Khula without husbands consent|Court can dissolve marriage if wife dislikes husband', 
         'PLD 1967 SC 97', 95, 'khula,divorce,muslim law'),
        
        (2, 'Abdul Waheed vs. Asma Jehangir', 1997, 'Supreme Court of Pakistan', 'Family Law', 
         'Interpreted Muslim Family Laws Ordinance|Defined procedure for talaq|Emphasized arbitration council role', 
         'PLD 1997 SC 301', 90, 'talaq,muslim law,arbitration'),
        
        (3, 'Allah Rakha vs. Federation of Pakistan', 2000, 'Lahore High Court', 'Family Law',
         'Child custody principles in Pakistani law|Best interests of child paramount|Mother preferred for young children',
         'PLD 2000 Lahore 425', 88, 'child custody,hizanat,guardianship'),
        
        # Criminal Law Cases
        (4, 'Muhammad Siddique vs. The State', 2019, 'Supreme Court of Pakistan', 'Criminal Law', 
         'Elaborated principles for grant of bail|Bail is rule, jail is exception|Considerations: nature of offense, evidence, delay in trial', 
         '2020 SCMR 1', 92, 'bail,criminal procedure'),
        
        (5, 'State vs. Muhammad Hussain', 2001, 'Supreme Court of Pakistan', 'Criminal Law',
         'Principles of Qisas and Diyat|Compensation to victims families|Islamic punishment provisions',
         'PLD 2001 SC 554', 85, 'qisas,diyat,criminal law'),
        
        (6, 'Benazir Bhutto vs. President of Pakistan', 1988, 'Supreme Court of Pakistan', 'Constitutional Law', 
         'Established principles of judicial review|Court can review presidential orders|Strengthened constitutional jurisdiction', 
         'PLD 1988 SC 416', 88, 'constitutional law,writ jurisdiction'),
        
        (7, 'Shehla Zia vs. WAPDA', 1994, 'Supreme Court of Pakistan', 'Constitutional Law', 
         'Expanded fundamental rights interpretation|Included right to healthy environment|Public interest litigation principles', 
         'PLD 1994 SC 693', 85, 'fundamental rights,environment,public interest'),
        
        # Property Law Cases
        (8, 'Muhammad Bashir vs. Settlement Commissioner', 1993, 'Supreme Court of Pakistan', 'Property Law',
         'Land ownership and title principles|Mutation and revenue records importance|Burden of proof in property disputes',
         'PLD 1993 SC 295', 82, 'property,land title,mutation'),
        
        # Commercial Law Cases
        (9, 'Hub Power Company vs. WAPDA', 2000, 'Supreme Court of Pakistan', 'Commercial Law',
         'Contract enforcement principles|International arbitration recognition|Power purchase agreements',
         'PLD 2000 SC 841', 80, 'contract,arbitration,commercial'),
        
        # Labor Law Cases
        (10, 'Pakistan Airlines vs. Pakistan Airlines Employees Union', 2010, 'Supreme Court of Pakistan', 'Labor Law',
         'Labor rights and union activities|Termination procedures|Collective bargaining rights',
         '2010 SCMR 1234', 78, 'labor,employment,union'),
        
        # Tax Law Cases
        (11, 'Commissioner vs. Sui Northern Gas Pipelines', 2015, 'Supreme Court of Pakistan', 'Tax Law',
         'Tax assessment principles|Appeal procedures in tax matters|Jurisdiction of tax authorities',
         '2015 PTD 1789', 75, 'tax,assessment,appeal'),
        
        # Intellectual Property Cases
        (12, 'Coca Cola vs. Mehran Bottlers', 2005, 'High Court of Sindh', 'Intellectual Property',
         'Trademark infringement principles|Brand protection|Passing off actions',
         '2005 CLD 456', 70, 'trademark,infringement,intellectual property'),
        
        # Banking Law Cases
        (13, 'National Bank vs. Ali Enterprises', 2012, 'Supreme Court of Pakistan', 'Banking Law',
         'Loan recovery procedures|Banking tribunal jurisdiction|Default and recovery principles',
         '2012 SCMR 987', 72, 'banking,loan,recovery'),
        
        # Cyber Law Cases
        (14, 'State vs. Cyber Criminal', 2020, 'High Court of Islamabad', 'Cyber Law',
         'Electronic evidence admissibility|Cyber crime investigation|PECA 2016 interpretation',
         '2020 PCrLJ 345', 68, 'cyber crime,electronic evidence,peca')
    ]
    
    cursor.executemany(
        '''INSERT INTO PRECEDENT_CASES 
           (CASE_ID, TITLE, YEAR, COURT, CATEGORY, KEY_POINTS, CITATION, RELEVANCE_SCORE, TAGS) 
           VALUES (:1, :2, :3, :4, :5, :6, :7, :8, :9)''',
        precedent_cases
    )

    # Insert Document Checklists - Expanded with more case types
    document_checklists = [
        # Divorce Documents
        (1, 'divorce', 'Nikah Nama (Marriage Certificate)', 1, 'Original marriage certificate with translation if in Urdu', 1),
        (2, 'divorce', 'CNIC Copies of Both Parties', 1, 'Computerized National Identity Cards', 1),
        (3, 'divorce', 'Proof of Residence', 1, 'Utility bills or rental agreement', 1),
        (4, 'divorce', 'Income Proof of Husband', 1, 'Salary slips or business documents for maintenance claims', 2),
        (5, 'divorce', 'Evidence of Grounds for Divorce', 0, 'Medical reports, witness statements, communication records', 3),
        
        # Criminal Bail Documents
        (6, 'criminal_bail', 'FIR Copy', 1, 'First Information Report with all sections', 1),
        (7, 'criminal_bail', 'Accused CNIC Copy', 1, 'Computerized National Identity Card', 1),
        (8, 'criminal_bail', 'Bail Application', 1, 'Properly drafted bail application', 1),
        (9, 'criminal_bail', 'Affidavit of Accused', 1, 'Sworn statement of the accused', 1),
        (10, 'criminal_bail', 'Surety Documents', 1, 'CNIC and property documents of surety', 2),
        
        # Property Transfer Documents
        (11, 'property_transfer', 'Title Deed', 1, 'Original ownership documents', 1),
        (12, 'property_transfer', 'Seller CNIC Copy', 1, 'Computerized National Identity Card', 1),
        (13, 'property_transfer', 'Buyer CNIC Copy', 1, 'Computerized National Identity Card', 1),
        (14, 'property_transfer', 'Mutation Documents', 1, 'Previous mutation records', 1),
        (15, 'property_transfer', 'No Objection Certificate', 1, 'NOC from relevant authorities', 2),
        
        # Contract Dispute Documents
        (16, 'contract_dispute', 'Original Contract/Agreement', 1, 'Signed contract with all terms', 1),
        (17, 'contract_dispute', 'Communication Records', 1, 'Emails, letters, meeting minutes', 1),
        (18, 'contract_dispute', 'Payment Proof', 1, 'Bank statements, receipts, invoices', 2),
        (19, 'contract_dispute', 'Performance Evidence', 0, 'Photos, delivery receipts, completion certificates', 3),
        
        # Labor Dispute Documents
        (20, 'labor_dispute', 'Employment Contract', 1, 'Original employment agreement', 1),
        (21, 'labor_dispute', 'Salary Slips', 1, 'Last 6 months salary records', 1),
        (22, 'labor_dispute', 'Termination Letter', 1, 'Official termination communication', 1),
        (23, 'labor_dispute', 'CNIC Copy', 1, 'Employee national identity card', 1),
        
        # Tax Appeal Documents
        (24, 'tax_appeal', 'Assessment Order', 1, 'Original tax assessment notice', 1),
        (25, 'tax_appeal', 'Tax Returns', 1, 'Filed income tax returns', 1),
        (26, 'tax_appeal', 'Bank Statements', 1, 'Relevant period bank records', 2),
        (27, 'tax_appeal', 'Business Documents', 0, 'Invoices, receipts, financial statements', 3),
        
        # Trademark Registration Documents
        (28, 'trademark_registration', 'Trademark Design', 1, 'Logo/symbol to be registered', 1),
        (29, 'trademark_registration', 'Business Registration', 1, 'Company incorporation documents', 1),
        (30, 'trademark_registration', 'CNIC Copy', 1, 'Applicant identity card', 1),
        (31, 'trademark_registration', 'User Affidavit', 1, 'Declaration of trademark use', 2),
        
        # Loan Recovery Documents
        (32, 'loan_recovery', 'Loan Agreement', 1, 'Original loan contract', 1),
        (33, 'loan_recovery', 'Default Notice', 1, 'Notice sent to defaulter', 1),
        (34, 'loan_recovery', 'Payment Records', 1, 'History of payments made', 2),
        (35, 'loan_recovery', 'Security Documents', 0, 'Mortgage, guarantee agreements', 3)
    ]
    
    cursor.executemany(
        '''INSERT INTO DOCUMENT_CHECKLISTS 
           (CHECKLIST_ID, CASE_TYPE, DOCUMENT_NAME, IS_MANDATORY, DESCRIPTION, PRIORITY) 
           VALUES (:1, :2, :3, :4, :5, :6)''',
        document_checklists
    )

    # Insert Legal Procedures - Expanded with more procedures
    legal_procedures = [
        # Family Law Procedures
        (1, 'divorce_talaq', 1, 'Serve notice of talaq to wife and arbitration council', '30 days', 'Rs. 500-2000', 'Family Court'),
        (2, 'divorce_talaq', 2, 'Arbitration council attempts reconciliation', '90 days', 'No additional fees', 'Arbitration Council'),
        (3, 'divorce_talaq', 3, 'Talaq becomes effective after arbitration period', '90 days total', 'Court fees applicable', 'Family Court'),
        (4, 'divorce_khula', 1, 'Wife files khula petition in family court', 'Immediate', 'Rs. 500-2000', 'Family Court'),
        (5, 'divorce_khula', 2, 'Court attempts reconciliation between parties', '30-60 days', 'No additional fees', 'Family Court'),
        (6, 'divorce_khula', 3, 'Court decree for khula and mehr settlement', '60-90 days', 'Court fees applicable', 'Family Court'),
        
        # Criminal Law Procedures
        (7, 'criminal_bail', 1, 'File bail application in appropriate court', 'Immediate', 'Rs. 1000-5000', 'Sessions Court/High Court'),
        (8, 'criminal_bail', 2, 'Serve notice to prosecution for arguments', '7 days', 'No additional fees', 'Same Court'),
        (9, 'criminal_bail', 3, 'Court hearing and bail decision', '7-30 days', 'Surety bond required', 'Same Court'),
        (10, 'criminal_trial', 1, 'FIR registration and investigation', '30-90 days', 'Police investigation', 'Police Station'),
        (11, 'criminal_trial', 2, 'Challan submission to court', '14 days after investigation', 'No additional fees', 'Trial Court'),
        (12, 'criminal_trial', 3, 'Trial proceedings and evidence recording', '6-24 months', 'Court fees and lawyer fees', 'Trial Court'),
        
        # Civil Litigation Procedures
        (13, 'civil_suit', 1, 'File plaint with cause of action', 'Immediate', 'Rs. 2000-10000', 'Civil Court'),
        (14, 'civil_suit', 2, 'Summons to defendant and written statement', '30 days', 'Process server fees', 'Same Court'),
        (15, 'civil_suit', 3, 'Framing of issues and evidence recording', '3-12 months', 'Court fees and lawyer fees', 'Same Court'),
        
        # Commercial Arbitration Procedures
        (16, 'commercial_arbitration', 1, 'Notice of arbitration to other party', 'Immediate', 'Arbitration fees', 'Arbitration Tribunal'),
        (17, 'commercial_arbitration', 2, 'Appointment of arbitrators and proceedings', '30-60 days', 'Arbitrator fees', 'Same Tribunal'),
        (18, 'commercial_arbitration', 3, 'Arbitration award and enforcement', '3-6 months', 'Enforcement fees', 'Same Tribunal'),
        
        # Tax Appeal Procedures
        (19, 'tax_appeal', 1, 'File appeal with Commissioner Appeals', '30 days from assessment', 'No additional fees', 'FBR Commissioner'),
        (20, 'tax_appeal', 2, 'Hearing and decision by Commissioner', '60-90 days', 'No additional fees', 'Same Authority'),
        (21, 'tax_appeal', 3, 'Further appeal to Appellate Tribunal', '30 days from decision', 'Tribunal fees', 'Appellate Tribunal')
    ]
    
    cursor.executemany(
        '''INSERT INTO LEGAL_PROCEDURES 
           (PROCEDURE_ID, PROCEDURE_TYPE, STEP_NUMBER, STEP_DESCRIPTION, TIMELINE, COURT_FEES, COURT_JURISDICTION) 
           VALUES (:1, :2, :3, :4, :5, :6, :7)''',
        legal_procedures
    )

    # Insert Success Factors - Expanded with more factors
    success_factors = [
        # Family Law Success Factors
        (1, 1, 'Proper documentation of marriage and grounds', 1),
        (2, 1, 'Witness testimony supporting claims', 2),
        (3, 1, 'Arbitration council involvement and report', 2),
        (4, 1, 'Legal representation by experienced lawyer', 1),
        (5, 1, 'Child welfare considerations in custody cases', 1),
        
        # Criminal Law Success Factors
        (6, 2, 'Strong evidence and witness credibility', 1),
        (7, 2, 'Compliance with procedural requirements', 1),
        (8, 2, 'Previous legal precedents supporting case', 2),
        (9, 2, 'Nature and severity of the offense', 1),
        (10, 2, 'Defendant criminal history', 2),
        
        # Property Law Success Factors
        (11, 3, 'Clear title and ownership documents', 1),
        (12, 3, 'Proper revenue records and mutations', 1),
        (13, 3, 'Legal verification of documents', 2),
        (14, 3, 'No encumbrances or disputes on property', 1),
        (15, 3, 'Survey and measurement reports', 2),
        
        # Commercial Law Success Factors
        (16, 4, 'Well-drafted contracts and agreements', 1),
        (17, 4, 'Clear terms and conditions', 1),
        (18, 4, 'Performance evidence and records', 2),
        (19, 4, 'Expert witness testimony', 2),
        
        # Constitutional Law Success Factors
        (20, 5, 'Clear violation of fundamental rights', 1),
        (21, 5, 'Public interest and impact', 2),
        (22, 5, 'Previous judicial interpretations', 2),
        
        # Labor Law Success Factors
        (23, 6, 'Employment contract compliance', 1),
        (24, 6, 'Documented employment history', 1),
        (25, 6, 'Witness testimony from colleagues', 2),
        
        # Tax Law Success Factors
        (26, 7, 'Complete financial documentation', 1),
        (27, 7, 'Professional tax consultant assistance', 2),
        (28, 7, 'Compliance history and records', 2),
        
        # Intellectual Property Success Factors
        (29, 8, 'Original and distinctive trademark', 1),
        (30, 8, 'Evidence of prior use', 1),
        (31, 8, 'Professional IP attorney representation', 2),
        
        # Banking Law Success Factors
        (32, 9, 'Complete loan documentation', 1),
        (33, 9, 'Default evidence and notices', 1),
        (34, 9, 'Security documentation', 2),
        
        # Cyber Law Success Factors
        (35, 12, 'Digital evidence preservation', 1),
        (36, 12, 'Expert technical testimony', 2),
        (37, 12, 'Compliance with PECA procedures', 1)
    ]
    
    cursor.executemany(
        'INSERT INTO SUCCESS_FACTORS (FACTOR_ID, AREA_ID, FACTOR_DESCRIPTION, IMPORTANCE_LEVEL) VALUES (:1, :2, :3, :4)',
        success_factors
    )

    conn.commit()
    cursor.close()
    conn.close()
    print("Comprehensive legal data inserted successfully!")

if __name__ == "__main__":
    insert_legal_data()