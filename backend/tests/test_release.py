import json
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

from scripts.package_local import FILES, package


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "source"
        self.root.mkdir()
        for source in FILES:
            path = self.root / source
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"fixture")
        (self.root / "requirements.txt").write_text("fastapi==0.141.1\n")
        (self.root / "package.json").write_text('{"version":"1.0.1"}')
        packages = {"": {"version": "1.0.1"}}
        for name in ("react", "react-dom", "scheduler", "vite"):
            packages["node_modules/" + name] = {"version": "1.2.3"}
            (self.root / "node_modules" / name / "package.json").write_text('{"version":"1.2.3"}')
        (self.root / "package-lock.json").write_text(json.dumps({"version": "1.0.1", "packages": packages}))
        (self.root / "dist/assets").mkdir(parents=True, exist_ok=True)
        (self.root / "dist/index.html").write_text("<html></html>")
        (self.root / "dist/assets/index-fixture.js").write_bytes(b"fixture js")
        (self.root / ".env").write_text("private")

    def test_deterministic_package_excludes_private_files_and_preserves_notices(self):
        first = Path(self.temp.name) / "one.zip"
        second = Path(self.temp.name) / "two.zip"
        package(self.root, first)
        package(self.root, second)
        self.assertEqual(first.read_bytes(), second.read_bytes())
        with ZipFile(first) as archive:
            self.assertIsNone(archive.testzip())
            self.assertNotIn(".env", archive.namelist())
            self.assertIn("dist/index.html", archive.namelist())
            self.assertIn("licenses/react.txt", archive.namelist())
            self.assertIn("docs/FONTES.md", archive.namelist())
            self.assertIn("licenses/Biblia-Livre.txt", archive.namelist())
            self.assertEqual(archive.read("VERSION.txt"), b"1.0.1\n")
            self.assertIn("licenses/python/fastapi/LICENSE", archive.namelist())
            self.assertNotIn("httpx", archive.read("licenses/python/DEPENDENCIAS.txt").decode())
        with self.assertRaises(FileExistsError):
            package(self.root, first)
        self.assertEqual(first.read_bytes(), second.read_bytes())
        self.assertEqual(list(first.parent.glob(".local-release-*")), [])

    def test_rejects_symlink_and_unexpected_output(self):
        asset = self.root / "dist/assets/index-fixture.js"
        asset.unlink()
        asset.symlink_to(self.root / ".env")
        target = Path(self.temp.name) / "bad.zip"
        with self.assertRaises(ValueError):
            package(self.root, target)
        self.assertFalse(target.exists())
        asset.unlink()
        asset.write_bytes(b"fixture js")
        (self.root / "dist/.env").write_text("unexpected")
        with self.assertRaises(ValueError):
            package(self.root, target)
        self.assertFalse(target.exists())
