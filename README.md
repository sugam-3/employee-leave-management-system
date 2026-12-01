# Employee Leave Management System (ELMS)

Full-stack web application: React + Vite + Tailwind (frontend), Django + DRF + Simple JWT (backend), PostgreSQL (database).

## Requirements
Python 3.12+, Node.js 20+, PostgreSQL 14+, Git.

## Backend setup (Windows CMD)
```
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```
Edit `backend\.env` with your secret key and database password, create the `elms_db` database and `elms_user` in PostgreSQL, then:
```
python manage.py check
python manage.py runserver
```
Health check: http://localhost:8000/api/v1/health/

## Frontend setup (Windows CMD)
```
cd frontend
npm install
copy .env.example .env
npm run dev
```
App: http://localhost:5173

## Status
Phase 1 (project setup): complete when both health checks pass.