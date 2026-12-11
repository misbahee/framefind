import os
import shutil
import subprocess
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
HF_DOCKERFILE = BACKEND_DIR / "Dockerfile.huggingface"
HF_STARTUP_SCRIPT = BACKEND_DIR / "start-hf.sh"


def test_hf_dockerfile_configures_non_root_uid_1000_and_port_7860():
    """Verify HF Space Dockerfile runs as UID 1000 with pre-cached weights on port 7860."""
    assert HF_DOCKERFILE.is_file()
    content = HF_DOCKERFILE.read_text()

    assert "python:3.12-slim-bookworm" in content
    assert "redis-server" in content
    assert "useradd -m -u 1000" in content
    assert "/home/user/.insightface" in content
    assert "HOME=/home/user" in content
    assert "USER 1000" in content
    assert "EXPOSE 7860" in content
    assert 'CMD ["/app/start-hf.sh"]' in content


def test_hf_startup_script_is_valid_executable_and_starts_all_services():
    """Verify startup script is valid bash, executable, and starts all services."""
    assert HF_STARTUP_SCRIPT.is_file()
    assert os.access(HF_STARTUP_SCRIPT, os.X_OK)

    bash_bin = shutil.which("bash")
    if bash_bin is not None:
        result = subprocess.run(
            [bash_bin, "-n", str(HF_STARTUP_SCRIPT)],
            capture_output=True,
            text=True,
            check=False,
        )
        assert result.returncode == 0, result.stderr

    content = HF_STARTUP_SCRIPT.read_text()
    assert "redis-server" in content
    assert "redis-cli" in content
    assert "alembic upgrade head" in content
    assert "celery -A app.celery_app worker" in content
    assert "uvicorn app.main:app" in content
    assert "7860" in content
