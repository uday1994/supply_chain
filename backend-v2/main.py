import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import engine, Base
from seed_data import seed_if_empty
from routers import dashboard, agents, actions, upload, supply_tracker, inventory, supply_agent

load_dotenv()

Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Only seeds mock data if the DB is empty — uploaded data is preserved across restarts
    seed_if_empty()
    yield


app = FastAPI(title="Supply Chain Intelligence API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(dashboard.router_v1)
app.include_router(agents.router)
app.include_router(actions.router)
app.include_router(upload.router)
app.include_router(supply_tracker.router)
app.include_router(inventory.router)
app.include_router(supply_agent.router)
app.include_router(actions.router_v1)


@app.get("/")
def root():
    return {"status": "Supply Chain Intelligence API is running"}
