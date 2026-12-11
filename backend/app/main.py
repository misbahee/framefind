from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import v1_router
from app.core.config import settings
from app.core.exceptions import (
    AuthenticationError,
    DomainError,
    EventNotFoundError,
    EventNotReadyError,
    InvalidCoverPhotoError,
    InvalidInvitationError,
    InvalidSelfieError,
    InvalidUploadError,
    InvitationNotFoundError,
    NoPhotoAccessError,
    NotEventOrganizerError,
    PhotoNotFoundError,
    SelfieTooLargeError,
    StorageObjectMissingError,
)
from app.core.health import health_router
from app.photos.face_recognition import face_recognition_service

EXCEPTION_STATUS_MAP: dict[type[DomainError], int] = {
    AuthenticationError: status.HTTP_401_UNAUTHORIZED,
    EventNotFoundError: status.HTTP_404_NOT_FOUND,
    PhotoNotFoundError: status.HTTP_404_NOT_FOUND,
    InvitationNotFoundError: status.HTTP_404_NOT_FOUND,
    InvalidInvitationError: status.HTTP_403_FORBIDDEN,
    NotEventOrganizerError: status.HTTP_403_FORBIDDEN,
    NoPhotoAccessError: status.HTTP_403_FORBIDDEN,
    EventNotReadyError: status.HTTP_409_CONFLICT,
    StorageObjectMissingError: status.HTTP_400_BAD_REQUEST,
    InvalidUploadError: status.HTTP_400_BAD_REQUEST,
    InvalidCoverPhotoError: status.HTTP_400_BAD_REQUEST,
    InvalidSelfieError: status.HTTP_400_BAD_REQUEST,
    SelfieTooLargeError: status.HTTP_413_CONTENT_TOO_LARGE,
}


@asynccontextmanager
async def lifespan(app: FastAPI):
    face_recognition_service._load()
    app.state.face_recognition = face_recognition_service

    yield

    app.state.face_recognition = None


async def domain_error_handler(request: Request, exc: DomainError) -> JSONResponse:
    """Map domain exceptions to their configured HTTP status responses."""
    status_code = EXCEPTION_STATUS_MAP.get(type(exc), status.HTTP_400_BAD_REQUEST)
    return JSONResponse(status_code=status_code, content={"detail": exc.message})


def create_app(cors_origins: list[str] | None = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    application = FastAPI(lifespan=lifespan)

    origins = settings.cors_origins_list if cors_origins is None else cors_origins
    if origins:
        application.add_middleware(
            CORSMiddleware,
            allow_origins=origins,
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    application.add_exception_handler(DomainError, domain_error_handler)
    application.include_router(health_router)
    application.include_router(v1_router, prefix="/api")
    return application


app = create_app()
