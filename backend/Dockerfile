# --- Stage 1: Builder ---
FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim AS builder
# this wil pull the image from the online imge repo

# this will do the mkdir app, then cd app
WORKDIR /app

# Copy dependency files first (so Docker caches this layer)
COPY pyproject.toml uv.lock ./

# this run command is used to run while building the image.
RUN uv sync --locked --no-install-project --no-dev

#Download the insightfacemodel in stage 1( saves to /root/.insightface) so we will copy this in stage2
#so we wont be downloading it when running the fastapi instance
RUN /app/.venv/bin/python -c "from insightface.app import FaceAnalysis; FaceAnalysis(name='buffalo_l')" \
    && rm -f /root/.insightface/models/*.zip

# --- Stage 2: Final Runtime Image --- (the final image will only have the last stage.)
FROM python:3.12-slim

WORKDIR /app

# Copy ONLY the built virtual environment from Stage 1 (no uv binary, no build cache)
COPY --from=builder /app/.venv /app/.venv

#copy the downloaded insightface in the stage1
COPY --from=builder /root/.insightface /root/.insightface

# Copy your code and run
COPY . .

# this CMD defines the default command that executes when we start a container
CMD ["/app/.venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
