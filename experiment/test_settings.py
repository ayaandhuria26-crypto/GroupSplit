"""The settings come from the environment first, and from .env.local only if one is missing."""
import pytest

from experiment import settings
from experiment.settings import NAMES, SettingsError, accounts, load_settings


@pytest.fixture(autouse=True)
def env_file(monkeypatch, tmp_path):
    """No settings in the environment, and an own .env.local that doesn't exist yet."""
    for name in NAMES:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(settings, "ENV_FILE", tmp_path / ".env.local")
    return tmp_path / ".env.local"


def test_the_file_is_not_opened_when_everything_is_in_the_environment(monkeypatch, env_file):
    for name in NAMES:
        monkeypatch.setenv(name, f"my {name}")
    env_file.mkdir()  # opening a folder would fail
    assert load_settings() == {name: f"my {name}" for name in NAMES}


def test_what_is_missing_comes_from_the_file(monkeypatch, env_file):
    monkeypatch.setenv("CRON_SECRET", "from here")
    env_file.write_text('# keys\nGOOGLE_CLIENT_ID=id=1\nGOOGLE_CLIENT_SECRET="quoted"\nCRON_SECRET=from the file\n'
                        "SUPABASE_SECRET_KEY=never ours\nEXPERIMENT_ACCOUNTS=a@x.example\n", encoding="utf-8")
    assert load_settings() == {"GOOGLE_CLIENT_ID": "id=1", "GOOGLE_CLIENT_SECRET": "quoted",
                               "CRON_SECRET": "from here", "EXPERIMENT_ACCOUNTS": "a@x.example"}


def test_a_missing_setting_is_named_and_no_value_is_shown(env_file):
    env_file.write_text("GOOGLE_CLIENT_ID=very-secret\nCRON_SECRET=\n", encoding="utf-8")
    with pytest.raises(SettingsError) as problem:
        load_settings()
    assert "GOOGLE_CLIENT_SECRET, CRON_SECRET, EXPERIMENT_ACCOUNTS" in str(problem.value)
    assert "very-secret" not in str(problem.value)


def test_the_accounts_get_their_letters_in_order():
    assert accounts({"EXPERIMENT_ACCOUNTS": " One@x.example, two@x.example,"}) == {"A": "one@x.example", "B": "two@x.example"}
