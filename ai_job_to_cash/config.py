# config.py
import os

ROUTER_BASE_URL = os.getenv("ROUTER_BASE_URL", "http://127.0.0.1:20128/v1")
ROUTER_API_KEY = os.getenv("ROUTER_API_KEY", "9router-local-key")
APEC_BROWSER_API_URL = os.getenv("APEC_BROWSER_API_URL", "http://127.0.0.1:20129")

MODEL_MAP = {
    "extractor": "gpt-4o-mini",
    "policy": "gpt-4o-mini",
    "scorer": "gpt-4o-mini",
    "proposal": "gpt-4o",
    "default": "gpt-4o-mini"
}
