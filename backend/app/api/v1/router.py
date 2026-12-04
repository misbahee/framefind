from fastapi import APIRouter

from app.auth import router as auth_router_mod
from app.events import router as events_router_mod
from app.invitations import router as invitations_router_mod
from app.photos import router as photos_router_mod

v1_router = APIRouter(prefix="/v1")

v1_router.include_router(auth_router_mod.router)
v1_router.include_router(events_router_mod.router)
v1_router.include_router(invitations_router_mod.router)
v1_router.include_router(photos_router_mod.router)
