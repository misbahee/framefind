class DomainError(Exception):
    """Base class for domain errors mapped to HTTP status codes in main.py."""

    def __init__(self, message: str):
        self.message = message
        super().__init__(message)


class AuthenticationError(DomainError):
    pass


class EventNotFoundError(DomainError):
    pass


class PhotoNotFoundError(DomainError):
    pass


class InvitationNotFoundError(DomainError):
    pass


class InvalidInvitationError(DomainError):
    pass


class NotEventOrganizerError(DomainError):
    pass


class NoPhotoAccessError(DomainError):
    pass


class EventNotReadyError(DomainError):
    pass


class StorageObjectMissingError(DomainError):
    pass


class InvalidUploadError(DomainError):
    pass


class InvalidCoverPhotoError(DomainError):
    pass


class InvalidSelfieError(DomainError):
    pass


class SelfieTooLargeError(DomainError):
    pass
