"""Run the whole website on your own computer with one command: python run_local.py

It needs only Python. The first run creates a private environment, a small local PostgreSQL
database and demo data. Later runs reuse them. Nothing here is used by the online version.
"""

import mimetypes
import os
import secrets
import socket
import subprocess
import sys
import threading
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
WEBSITE = ROOT / "frontend" / "dist"
LOCAL = ROOT / ".local"
VENV = LOCAL / "venv"
PYTHON = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
LOCAL_DATABASE_PACKAGE = "pixeltable-pgserver==0.7.2"


def prepare_environment():
    """Install the backend's packages into .local/venv, only when they changed."""
    wanted = (BACKEND / "requirements.txt").read_text(encoding="utf-8") + LOCAL_DATABASE_PACKAGE
    marker = LOCAL / "installed.txt"
    if PYTHON.exists() and marker.exists() and marker.read_text(encoding="utf-8") == wanted:
        return
    print("First start: installing packages. This needs internet and a few minutes...", flush=True)
    LOCAL.mkdir(exist_ok=True)
    subprocess.run([sys.executable, "-m", "venv", str(VENV)], check=True)
    subprocess.run(
        [str(PYTHON), "-m", "pip", "install", "--quiet", "--disable-pip-version-check",
         "-r", str(BACKEND / "requirements.txt"), LOCAL_DATABASE_PACKAGE],
        check=True,
    )
    marker.write_text(wanted, encoding="utf-8")


def prepare_settings():
    """Create backend/.env with a random secret, unless it already exists."""
    env_file = BACKEND / ".env"
    if not env_file.exists():
        text = (BACKEND / ".env.example").read_text(encoding="utf-8")
        text = text.replace("replace-me-with-a-long-random-value", secrets.token_urlsafe(48))
        env_file.write_text(text, encoding="utf-8")


def is_aptivora(port: int) -> bool:
    try:
        # Windows takes about 2 seconds to refuse a closed port, so check quickly first.
        socket.create_connection(("127.0.0.1", port), timeout=0.3).close()
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=3) as reply:
            return b"ai_mode" in reply.read()
    except OSError:
        return False


def choose_port() -> int:
    """Use 8000, or the next free port when another program has it."""
    for port in range(8000, 8020):
        with socket.socket() as probe:
            probe.settimeout(0.3)
            if probe.connect_ex(("127.0.0.1", port)) != 0:
                return port
    raise SystemExit("Ports 8000 to 8019 are all busy. Close some programs and try again.")


def add_website(app):
    """Serve the built React app next to the API, so one address is enough."""
    from fastapi import HTTPException
    from fastapi.responses import FileResponse

    # Windows can have a wrong type for .js in its registry, and browsers then refuse to run it.
    mimetypes.add_type("text/javascript", ".js")
    mimetypes.add_type("text/css", ".css")
    mimetypes.add_type("image/svg+xml", ".svg")

    @app.get("/{path:path}", include_in_schema=False)
    def website(path: str):
        if path.startswith("api/"):
            raise HTTPException(404, "Not found")
        file = (WEBSITE / path).resolve()
        if file.is_file() and file.is_relative_to(WEBSITE):
            return FileResponse(file)
        return FileResponse(WEBSITE / "index.html")  # React Router shows the right page


def run():
    import pixeltable_pgserver
    import uvicorn

    print("Starting the local database...", flush=True)
    data = LOCAL / "database"
    data.mkdir(exist_ok=True)
    os.environ["DATABASE_URL"] = pixeltable_pgserver.get_server(data).get_uri()
    os.chdir(BACKEND)
    sys.path.insert(0, str(BACKEND))
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], check=True)
    subprocess.run([sys.executable, "-m", "app.database.seed"], check=True)

    from app.core.config import get_settings
    from app.main import app

    add_website(app)
    port = choose_port()
    address = f"http://localhost:{port}"
    if not get_settings().gemini_api_key:
        print(f"\nNOTE: this copy has no AI key, so live AI is off.\nAdd GEMINI_API_KEY to {BACKEND / '.env'}")
    print(f"\nAptivora is running at {address}\nFolder: {ROOT}\nKeep this window open. Press Ctrl+C to stop.\n", flush=True)
    if "--no-browser" not in sys.argv:
        threading.Timer(2, webbrowser.open, [address]).start()
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


def main():
    if sys.version_info < (3, 12):
        raise SystemExit("Please install Python 3.12 or newer from https://www.python.org/downloads/")
    if not (WEBSITE / "index.html").exists():
        raise SystemExit("The website is not built yet. Run: cd frontend, npm install, npm run build")
    for port in range(8000, 8020):
        if is_aptivora(port):
            print(f"Aptivora is already running at http://localhost:{port}")
            webbrowser.open(f"http://localhost:{port}")
            return
    prepare_environment()
    prepare_settings()
    if Path(sys.prefix).resolve() == VENV.resolve():
        run()
        return
    environment = {**os.environ, "PYTHONUTF8": "1"}
    raise SystemExit(subprocess.call([str(PYTHON), str(ROOT / "run_local.py"), *sys.argv[1:]], env=environment))


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("Stopped.")
