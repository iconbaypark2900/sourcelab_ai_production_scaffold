"""The registry must point at its files on any machine, not only its author's."""

from __future__ import annotations

import json
from pathlib import Path

from sourcelab.sources.registry import SourceRegistry, same_file


def _project(root: Path) -> Path:
    (root / "data" / "notes").mkdir(parents=True)
    (root / "data" / "notes" / "a.md").write_text("# A", encoding="utf-8")
    return root


def test_the_shipped_registry_holds_no_absolute_path():
    entries = json.loads(Path("data/source_registry.json").read_text(encoding="utf-8"))
    absolute = [e["source_id"] for e in entries["sources"] if Path(e["path"] or "").is_absolute()]
    assert absolute == []


def test_every_shipped_source_file_exists():
    registry = SourceRegistry.load_from_json(Path("data/source_registry.json"))
    assert [e for e in registry.validate() if "file not found" in e] == []


def test_a_project_file_is_saved_relative_and_found_after_a_move(tmp_path, monkeypatch):
    first = _project(tmp_path / "first")
    source = SourceRegistry._create_source_record(
        "a", first / "data" / "notes" / "a.md", "# A", "hash", "local", "note", "C")
    SourceRegistry([source]).save_to_json(first / "data" / "source_registry.json")

    second = tmp_path / "second"
    first.rename(second)
    monkeypatch.chdir(tmp_path)  # the working directory must not matter
    registry = SourceRegistry.load_from_json(second / "data" / "source_registry.json")
    assert Path(registry.get("a").path) == second / "data" / "notes" / "a.md"


def test_a_file_outside_the_project_keeps_its_full_path(tmp_path):
    project = _project(tmp_path / "project")
    outside = tmp_path / "b.md"
    outside.write_text("# B", encoding="utf-8")
    source = SourceRegistry._create_source_record("b", outside, "# B", "hash", "x", "note", "C")
    SourceRegistry([source]).save_to_json(project / "data" / "source_registry.json")
    saved = json.loads((project / "data" / "source_registry.json").read_text(encoding="utf-8"))
    assert saved["sources"][0]["path"] == str(outside)


def test_same_file_sees_through_relative_paths(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    assert same_file("a.md", str(tmp_path / "a.md"))
    assert not same_file("a.md", "b.md")
    assert not same_file("a.md", None)
