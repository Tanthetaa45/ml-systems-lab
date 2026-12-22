"""ProvenanceProbe: git state from a real temporary repository, and the no-git fallback.

WHAT THIS FILE IS FOR
    Checks clean vs. dirty, that changes outside the source folder don't count, and that without
    a repository the configured GIT_COMMIT is used and "dirty" is unknown.

WHERE IT SITS IN THE WORKFLOW
    make worker-test / CI -> pytest -> creates a throwaway git repository in a temp folder.

ON THE FRONTEND
    Nothing: test only.
"""

import subprocess
from pathlib import Path

from mlsl_worker.core.environment import ProvenanceProbe


def _git(repo: Path, *args: str) -> None:
    identity = ["-c", "user.name=t", "-c", "user.email=t@example.test"]
    subprocess.run(["git", *identity, *args], cwd=repo, check=True, capture_output=True)


def test_git_state_only_looks_at_the_source_folder(tmp_path: Path) -> None:
    source = tmp_path / "src"
    source.mkdir()
    (source / "module.py").write_text("x = 1\n")
    _git(tmp_path, "init")
    _git(tmp_path, "add", ".")
    _git(tmp_path, "-c", "commit.gpgsign=false", "commit", "-m", "first")
    probe = ProvenanceProbe(source_dir=source)

    (tmp_path / "notes.md").write_text("docs are not code")
    clean = probe.capture("cpu")
    assert len(clean.git_commit) == 40
    assert clean.git_dirty is False

    (source / "module.py").write_text("x = 2\n")
    assert probe.capture("cpu").git_dirty is True


def test_without_a_repository_the_configured_commit_is_used(tmp_path: Path) -> None:
    provenance = ProvenanceProbe("abc1234", source_dir=tmp_path).capture("cpu")
    assert (provenance.git_commit, provenance.git_dirty) == ("abc1234", None)
    assert provenance.environment["device"] == "cpu"
    assert provenance.environment["packages"]["numpy"]
