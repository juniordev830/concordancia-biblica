"""Assemble a local, source-independent distribution candidate after a Vite build."""
import argparse
import hashlib
import io
import os
import tempfile
import re
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile, ZipInfo

FILES = {
    "LICENSE": "LICENSE",
    "docs/FONTES.md": "docs/FONTES.md",
    "docs/API.md": "docs/API.md",
    "docs/USO_LOCAL.md": "README.md",
    "requirements.txt": "requirements.txt",
    "backend/__init__.py": "backend/__init__.py",
    "backend/main.py": "backend/main.py",
    "backend/search.py": "backend/search.py",
    "backend/corpus.py": "backend/corpus.py",
    "backend/data/porbr2018_vpl.txt.gz": "backend/data/porbr2018_vpl.txt.gz",
    "src/assets/DM-Sans-LICENSE.txt": "licenses/DM-Sans.txt",
    "node_modules/react/LICENSE": "licenses/react.txt",
    "node_modules/react-dom/LICENSE": "licenses/react-dom.txt",
    "node_modules/scheduler/LICENSE": "licenses/scheduler.txt",
    "node_modules/vite/LICENSE.md": "licenses/vite.txt",
}
ASSET = re.compile(r"dist/assets/[A-Za-z0-9_-]+\.(js|css|woff2)")


def read(root: Path, relative: str) -> bytes:
    path = root / relative
    if any(parent.is_symlink() for parent in (path, *path.parents) if parent != root and root in parent.parents):
        raise ValueError(f"Link simbólico não permitido: {relative}")
    if not path.is_file():
        raise ValueError(f"Arquivo obrigatório ausente: {relative}")
    return path.read_bytes()


def package(root: Path, output: Path) -> None:
    entries = {dest: read(root, source) for source, dest in FILES.items()}
    dist = root / "dist"
    if dist.is_symlink() or (dist / "assets").is_symlink():
        raise ValueError("Build não pode conter links simbólicos")
    built = []
    for path in dist.rglob("*"):
        relative = path.relative_to(root).as_posix()
        if relative == "dist/assets" and path.is_dir() and not path.is_symlink():
            continue
        if relative != "dist/index.html" and not ASSET.fullmatch(relative):
            raise ValueError(f"Arquivo inesperado no build: {relative}")
        entries[relative] = read(root, relative)
        built.append(relative)
    if "dist/index.html" not in built or not any(path.endswith(".js") for path in built):
        raise ValueError("Build incompleto; execute npm run build")
    entries["SHA256SUMS"] = "".join(
        f"{hashlib.sha256(data).hexdigest()}  {name}\n" for name, data in sorted(entries.items())
    ).encode()
    buffer = io.BytesIO()
    with ZipFile(buffer, "w", compression=ZIP_STORED) as archive:
        for name, data in sorted(entries.items()):
            info = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data)
    # Publish the fully written candidate only if the destination is absent.
    # A same-directory hard link makes this atomic without overwriting.
    fd, temporary = tempfile.mkstemp(prefix=".local-release-", dir=output.parent)
    try:
        with os.fdopen(fd, "wb") as file:
            file.write(buffer.getvalue())
            file.flush()
            os.fsync(file.fileno())
        os.link(temporary, output)
    finally:
        Path(temporary).unlink()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    package(Path(__file__).resolve().parents[1], args.output)
