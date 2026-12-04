from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

from app.api.v1.router import v1_router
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


app = FastAPI(lifespan=lifespan)


@app.exception_handler(DomainError)
async def domain_error_handler(request: Request, exc: DomainError) -> JSONResponse:
    status_code = EXCEPTION_STATUS_MAP.get(type(exc), status.HTTP_400_BAD_REQUEST)
    return JSONResponse(status_code=status_code, content={"detail": exc.message})


app.include_router(v1_router, prefix="/api")
