import csv
from datetime import datetime, timedelta
import random

# Define the CSV file name
csv_filename = 'Bookings.csv'

# Define the column headers based on the image
headers = [
    'BOOKING_ID',
    'LAWYER_ID', 
    'CLIENT_NAME',
    'CLIENT_EMAIL',
    'CLIENT_PHONE',
    'CASE_DETAILS',
    'PREFERRED_DATE',
    'PREFERRED_TIME',
    'STATUS',
    'CREATED_AT',
    'UPDATED_AT',
    'CASEID',
    'CASEFILE'
]

# Pakistani names data
pakistani_first_names_male = [
    'Ahmed', 'Ali', 'Muhammad', 'Usman', 'Bilal', 'Hassan', 'Hussain', 'Omar', 'Farhan', 'Saad',
    'Zain', 'Abdullah', 'Haris', 'Rizwan', 'Kamran', 'Faisal', 'Shahid', 'Nadeem', 'Tariq', 'Imran',
    'Waqas', 'Asif', 'Javed', 'Kashif', 'Noman', 'Salman', 'Adnan', 'Arsalan', 'Babar', 'Danish',
    'Ehsan', 'Fahad', 'Ghulam', 'Hamza', 'Ibrahim', 'Junaid', 'Khalid', 'Luqman', 'Majid', 'Nasir'
]

pakistani_first_names_female = [
    'Ayesha', 'Fatima', 'Zainab', 'Sana', 'Sadia', 'Maria', 'Amina', 'Khadija', 'Hina', 'Rabia',
    'Saima', 'Nida', 'Sara', 'Mehak', 'Anum', 'Bushra', 'Farah', 'Gulnaz', 'Hira', 'Iram',
    'Javeria', 'Kiran', 'Laiba', 'Mariam', 'Nadia', 'Palwasha', 'Qurat', 'Rukhsar', 'Saba', 'Tahira',
    'Uzma', 'Varda', 'Wajiha', 'Yasmin', 'Zara', 'Aisha', 'Bisma', 'Chanda', 'Dania', 'Erum'
]

pakistani_last_names = [
    'Khan', 'Ahmed', 'Ali', 'Raza', 'Hussain', 'Shah', 'Malik', 'Qureshi', 'Sheikh', 'Baig',
    'Chaudhry', 'Farooq', 'Iqbal', 'Javed', 'Mirza', 'Nawaz', 'Rashid', 'Siddiqui', 'Yousuf', 'Zafar',
    'Abbasi', 'Butt', 'Gill', 'Hashmi', 'Jamil', 'Khalid', 'Mughal', 'Pervaiz', 'Rahman', 'Saeed',
    'Tanveer', 'Umar', 'Virk', 'Warsi', 'Yaqoob', 'Zia', 'Alam', 'Bashir', 'Cheema', 'Dawood'
]

# Pakistani cities and domains
pakistani_domains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com']
pakistani_cell_providers = ['0300', '0301', '0302', '0303', '0304', '0305', '0306', '0307', '0308', '0309',
                           '0310', '0311', '0312', '0313', '0314', '0315', '0316', '0317', '0318', '0319',
                           '0320', '0321', '0322', '0323', '0324', '0325', '0326', '0327', '0328', '0329',
                           '0330', '0331', '0332', '0333', '0334', '0335', '0336', '0337', '0338', '0339',
                           '0340', '0341', '0342', '0343', '0344', '0345', '0346', '0347', '0348', '0349']

# Case types relevant to Pakistani legal context
case_types = [
    'Divorce Proceedings - Khula',
    'Criminal Defense - FIR Quashing',
    'Property Dispute - Land Ownership',
    'Business Contract - Partnership',
    'Personal Injury Claim - Accident',
    'Family Inheritance - Waris Certificate',
    'Employment Dispute - Termination',
    'Rental Agreement - Eviction',
    'Bank Loan Recovery',
    'Cyber Crime Complaint',
    'Domestic Violence Case',
    'Child Custody Battle',
    'Tax Evasion Defense',
    'Intellectual Property - Trademark',
    'Immigration Case - Visa Issues',
    'Drug Offense Defense',
    'Corruption Case - NAB Reference',
    'Tenant Rights Protection',
    'Business License Application',
    'Court Marriage Registration',
    'Property Transfer - Registry',
    'Consumer Protection Case',
    'Labor Union Dispute',
    'Banking Fraud Case',
    'Insurance Claim Dispute'
]

status_options = ['Pending', 'Confirmed', 'Completed', 'Cancelled']

# Function to generate Pakistani phone numbers
def generate_pakistani_phone():
    provider = random.choice(pakistani_cell_providers)
    number = ''.join([str(random.randint(0, 9)) for _ in range(7)])
    return f"{provider}-{number}"

# Function to generate Pakistani names
def generate_pakistani_name():
    if random.choice([True, False]):  # Male or Female
        first_name = random.choice(pakistani_first_names_male)
    else:
        first_name = random.choice(pakistani_first_names_female)
    
    last_name = random.choice(pakistani_last_names)
    return f"{first_name} {last_name}"

# Function to generate email from name
def generate_email(name):
    name_parts = name.lower().split()
    if len(name_parts) >= 2:
        email_prefix = f"{name_parts[0]}.{name_parts[1]}"
    else:
        email_prefix = name_parts[0]
    
    # Add random number to avoid duplicates
    email_prefix += str(random.randint(1, 999))
    domain = random.choice(pakistani_domains)
    return f"{email_prefix}@{domain}"

# Function to generate sample bookings data
def generate_bookings_data(num_records=260):
    bookings = []
    
    for i in range(1, num_records + 1):
        booking_id = f'BK{i:04d}'
        lawyer_id = f'L{random.randint(1, 25):02d}'  # 25 lawyers
        
        client_name = generate_pakistani_name()
        client_email = generate_email(client_name)
        client_phone = generate_pakistani_phone()
        
        case_details = random.choice(case_types)
        preferred_date = (datetime.now() + timedelta(days=random.randint(1, 90))).strftime('%Y-%m-%d')
        
        # Generate random time in 30-minute intervals during business hours
        hour = random.randint(9, 17)  # Business hours 9 AM to 5 PM
        minute = random.choice(['00', '30'])
        preferred_time = f'{hour:02d}:{minute}'
        
        status = random.choices(
            status_options, 
            weights=[30, 40, 25, 5],  # 30% Pending, 40% Confirmed, 25% Completed, 5% Cancelled
            k=1
        )[0]
        
        # Created at - some historical dates
        created_at = (datetime.now() - timedelta(days=random.randint(1, 365))).strftime('%Y-%m-%d %H:%M:%S')
        
        # Updated at - either same as created_at or more recent
        if random.random() > 0.4:  # 60% chance of being updated
            days_ago = random.randint(0, min(180, (datetime.now() - datetime.strptime(created_at, '%Y-%m-%d %H:%M:%S')).days))
            updated_at = (datetime.now() - timedelta(days=days_ago)).strftime('%Y-%m-%d %H:%M:%S')
        else:
            updated_at = created_at
        
        caseid = f'CASE{random.randint(1000, 9999)}'
        casefile = f'documents/case_{caseid}.pdf'
        
        booking = [
            booking_id,
            lawyer_id,
            client_name,
            client_email,
            client_phone,
            case_details,
            preferred_date,
            preferred_time,
            status,
            created_at,
            updated_at,
            caseid,
            casefile
        ]
        
        bookings.append(booking)
    
    return bookings

# Create and write to CSV file
def create_bookings_csv():
    try:
        with open(csv_filename, 'w', newline='', encoding='utf-8') as csvfile:
            writer = csv.writer(csvfile)
            
            # Write headers
            writer.writerow(headers)
            
            # Generate and write data
            bookings_data = generate_bookings_data(260)
            writer.writerows(bookings_data)
        
        print(f"CSV file '{csv_filename}' created successfully!")
        print(f"Generated {len(bookings_data)} booking records with Pakistani client data.")
        
        # Display first few records for verification
        print("\nFirst 5 records:")
        print("-" * 130)
        print(f"{'BOOKING_ID':<10} {'LAWYER_ID':<10} {'CLIENT_NAME':<20} {'STATUS':<12} {'PREFERRED_DATE':<15} {'CASE_DETAILS'}")
        print("-" * 130)
        for i, booking in enumerate(bookings_data[:5]):
            case_details_short = booking[5][:30] + "..." if len(booking[5]) > 30 else booking[5]
            print(f"{booking[0]:<10} {booking[1]:<10} {booking[2]:<20} {booking[8]:<12} {booking[6]:<15} {case_details_short}")
        
        # Show some statistics
        print(f"\nData Statistics:")
        print(f"Total records: {len(bookings_data)}")
        status_count = {}
        lawyer_count = {}
        for booking in bookings_data:
            status = booking[8]
            lawyer = booking[1]
            status_count[status] = status_count.get(status, 0) + 1
            lawyer_count[lawyer] = lawyer_count.get(lawyer, 0) + 1
        
        print("\nStatus Distribution:")
        for status, count in status_count.items():
            percentage = (count / len(bookings_data)) * 100
            print(f"  {status}: {count} records ({percentage:.1f}%)")
            
        print(f"\nNumber of lawyers: {len(lawyer_count)}")
        
    except Exception as e:
        print(f"Error creating CSV file: {e}")

# Function to read and display CSV contents
def display_csv_contents(show_records=5):
    try:
        print(f"\nReading first {show_records} records from '{csv_filename}':")
        print("=" * 150)
        
        with open(csv_filename, 'r', newline='', encoding='utf-8') as csvfile:
            reader = csv.reader(csvfile)
            for i, row in enumerate(reader):
                if i == 0:
                    print("HEADERS:", " | ".join(row))
                    print("-" * 150)
                elif i <= show_records:
                    print(f"Row {i}: {row}")
                else:
                    break
                    
    except Exception as e:
        print(f"Error reading CSV file: {e}")

# Main execution
if __name__ == "__main__":
    create_bookings_csv()
    display_csv_contents(5)