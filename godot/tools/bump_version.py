#!/usr/bin/env python3
"""Incrémente la version du jeu (source : godot/VERSION).

Usage :
  python godot/tools/bump_version.py [patch|minor|major] ["note pour CHANGELOG.md"] [--dry-run]

- patch : correctifs / ajustements (0.2.0 -> 0.2.1)
- minor : nouveau bloc de fonctionnalités (0.2.0 -> 0.3.0)
- major : refonte / jalon majeur (0.2.0 -> 1.0.0)

Met à jour godot/VERSION, la ligne `config/version="..."` de godot/project.godot
et ajoute une entrée datée en tête de godot/CHANGELOG.md (si une note est fournie
ou par défaut avec l'ancien/nouveau numéro).
"""
from __future__ import annotations

import datetime as _dt
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VERSION_FILE = ROOT / "VERSION"
PROJECT_FILE = ROOT / "project.godot"
CHANGELOG_FILE = ROOT / "CHANGELOG.md"


def parse(version: str) -> tuple[int, int, int]:
    base = version.strip().split("-")[0]
    parts = [int(p) if p.isdigit() else 0 for p in base.split(".")[:3]]
    while len(parts) < 3:
        parts.append(0)
    return parts[0], parts[1], parts[2]


def bump(version: str, level: str) -> str:
    major, minor, patch = parse(version)
    if level == "major":
        major, minor, patch = major + 1, 0, 0
    elif level == "minor":
        minor, patch = minor + 1, 0
    else:
        patch += 1
    return f"{major}.{minor}.{patch}"


def main(argv: list[str]) -> int:
    args = list(argv)
    dry_run = "--dry-run" in args
    if dry_run:
        args.remove("--dry-run")
    level = "patch"
    note = ""
    if args and args[0] in ("patch", "minor", "major"):
        level = args.pop(0)
    if args:
        note = args.pop(0)
    if not VERSION_FILE.exists():
        print(f"ERREUR : {VERSION_FILE} introuvable")
        return 1
    current = VERSION_FILE.read_text(encoding="utf-8").strip().split("-")[0]
    if not re.fullmatch(r"\d+\.\d+(\.\d+)?", current):
        current = "0.0.0"
    new_version = bump(current, level)
    print(f"{current} -> {new_version} ({level})" + (" [dry-run]" if dry_run else ""))
    if dry_run:
        return 0
    VERSION_FILE.write_text(new_version + "\n", encoding="utf-8")
    if PROJECT_FILE.exists():
        text = PROJECT_FILE.read_text(encoding="utf-8")
        if re.search(r'^config/version=".*"$', text, flags=re.M):
            text = re.sub(r'^config/version=".*"$', f'config/version="{new_version}"', text, flags=re.M)
        elif "[application]" in text:
            text = text.replace("[application]", f'[application]\nconfig/version="{new_version}"', 1)
        PROJECT_FILE.write_text(text, encoding="utf-8")
    today = _dt.date.today().isoformat()
    detail = note.strip() if note.strip() else f"Mise à jour {current} -> {new_version}"
    entry = f"## v{new_version} — {today}\n- {detail}\n"
    if CHANGELOG_FILE.exists():
        old = CHANGELOG_FILE.read_text(encoding="utf-8").strip("\n")
    else:
        old = "# Changelog — DUSKDROP : LAST OPS PROTOCOL (Godot)"
    if not old.startswith("#"):
        old = "# Changelog — DUSKDROP : LAST OPS PROTOCOL (Godot)\n\n" + old
    # Insère la nouvelle entrée juste après le titre, séparée par une ligne vide.
    title, sep, rest = old.partition("\n")
    rest = rest.strip("\n")
    new_text = title + "\n\n" + entry
    if rest:
        new_text += "\n" + rest
    CHANGELOG_FILE.write_text(new_text.rstrip("\n") + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
