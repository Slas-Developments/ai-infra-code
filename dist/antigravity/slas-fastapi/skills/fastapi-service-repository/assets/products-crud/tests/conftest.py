import os

import pytest


def pytest_sessionstart(session: pytest.Session) -> None:
    if "TEST_DATABASE_URL" in os.environ:
        pytest.exit(
            "TEST_DATABASE_URL no está permitida: el ejemplo solo usa SQLite temporal.",
            returncode=pytest.ExitCode.USAGE_ERROR,
        )
