import cv2
import numpy as np
from insightface.app import FaceAnalysis

from app.core.exceptions import InvalidSelfieError
from app.photos.image_decoder import decode_image


class FaceRecognitionService:
    def __init__(self):
        self._app = None

    def _load(self):
        """Load the model on first use — only runs in the Celery worker process."""
        if self._app is None:
            self._app = FaceAnalysis(
                name="buffalo_l",
                providers=["CPUExecutionProvider"],
            )
            self._app.prepare(
                ctx_id=-1,
                det_size=(640, 640),
            )

    def extract_embeddings(
        self,
        image: np.ndarray,
    ) -> list[list[float]]:
        self._load()

        faces = self._app.get(image)

        return [face.normed_embedding.tolist() for face in faces]


face_recognition_service = FaceRecognitionService()


def extract_selfie_embedding(selfie_bytes: bytes) -> list[float]:
    """Decode raw selfie bytes in RAM and return a single 512-dim face embedding."""
    try:
        image = decode_image(selfie_bytes)
    except Exception as exc:
        raise InvalidSelfieError("Could not decode selfie image") from exc
    if image is None:
        raise InvalidSelfieError("Could not decode selfie image")

    bgr_image = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
    embeddings = face_recognition_service.extract_embeddings(bgr_image)
    if not embeddings:
        raise InvalidSelfieError("No face detected in selfie")
    if len(embeddings) > 1:
        raise InvalidSelfieError("Selfie must contain a single face")
    return embeddings[0]
