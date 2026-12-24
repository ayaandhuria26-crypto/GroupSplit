"""The settings the real run needs: the site's keys, and the addresses of the test accounts.

They come from the environment. Only if one is missing there, .env.local is opened, and only the
names below are taken out of it. Nothing here ever prints a value.
"""
import os
from pathlib import Path

from experiment.scenario import LETTERS

NAMES = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "CRON_SECRET", "EXPERIMENT_ACCOUNTS"]
ENV_FILE = Path(__file__).parent.parent / ".env.local"


class SettingsError(ValueError):
    """A setting that is missing. Says its name, never a value."""


def read_env_file():
    """The settings above from .env.local, and nothing else that is in there."""
    found = {}
    for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        name, _, value = line.partition("=")
        if name.strip() in NAMES:
            found[name.strip()] = value.strip().strip("\"'")
    return found


def load_settings():
    settings = {name: os.environ.get(name, "").strip() for name in NAMES}
    if "" in settings.values() and ENV_FILE.exists():
        from_file = read_env_file()
        settings = {name: settings[name] or from_file.get(name, "") for name in NAMES}

    missing = [name for name in NAMES if not settings[name]]
    if missing:
        raise SettingsError(f"These settings are missing in .env.local: {', '.join(missing)}. README.md says what they are.")
    return settings


def accounts(settings):
    """Who plays whom: {"A": "first@gmail.com", "B": …}, in the order they are in the settings."""
    emails = [email.strip().lower() for email in settings["EXPERIMENT_ACCOUNTS"].split(",")]
    return dict(zip(LETTERS, [email for email in emails if email]))
