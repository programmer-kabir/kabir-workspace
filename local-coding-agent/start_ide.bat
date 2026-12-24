@echo off
cd /d "c:\Users\USER-01\Desktop\Kabir\local-coding-agent"
start "" "http://localhost:8000"
"C:\Users\USER-01\AppData\Local\Programs\Python\Python312\python.exe" -m uvicorn server:app --reload --port 8000
pause
