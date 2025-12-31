from dotenv import load_dotenv
import os

load_dotenv()  # Loads .env file in current folder

print("OPENAI_API_KEY =", os.getenv("OPENAI_API_KEY"))
