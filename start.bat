@echo off
echo ============================================================
echo      SERO Smart City OS - Local Bootstrap Launcher
echo ============================================================

echo [1/4] Checking python installation...
where python >nul 2>nul
if %errorlevel% neq 0 (
    echo Python not found in system PATH. Trying default windows path...
    set PYTHON_EXE=C:\Users\rahul\AppData\Local\Python\bin\python.exe
) else (
    set PYTHON_EXE=python
)

%PYTHON_EXE% --version >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: Python could not be resolved. Please verify installation path.
    pause
    exit /b 1
)

echo [2/4] Bootstrapping Backend API...
cd backend
start "SERO Backend (FastAPI)" cmd /c "%PYTHON_EXE% -m pip install -r requirements.txt && %PYTHON_EXE% -m uvicorn app.main:app --port 8000 --reload"
cd ..

echo [3/4] Bootstrapping Frontend client...
cd frontend
start "SERO Frontend (NextJS)" cmd /c "npm install && npm run dev"
cd ..

echo [4/4] Both services started in separate terminal windows.
echo - Backend FastAPI Swagger Docs: http://127.0.0.1:8000/api/docs
echo - Frontend NextJS Dashboard: http://localhost:3000
echo ============================================================
pause
