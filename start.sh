#!/bin/bash
# AgentForge startup script

echo "⬡ Starting AgentForge..."

# Backend
echo "Starting FastAPI backend on :8000..."
cd backend
pip install fastapi uvicorn pydantic -q
uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!
cd ..

# Frontend
echo "Starting React frontend on :3000..."
cd frontend
npm install -q
npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "✓ Backend  → http://localhost:8000"
echo "✓ Frontend → http://localhost:3000"
echo "✓ API docs → http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both servers."

wait $BACKEND_PID $FRONTEND_PID
