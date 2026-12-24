import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from scripts.package_local import python_notices

class PackageNoticesTests(unittest.TestCase):
    def test_missing_distribution_rejected(self):
        with TemporaryDirectory() as d:
            p = Path(d) / "requirements.txt"
            p.write_text("concord-fixture-absent==1.0\n")
            with self.assertRaises(ValueError):
                python_notices(p)

    def test_runtime_inventory(self):
        notices = python_notices(Path("requirements.txt"))
        self.assertIn("licenses/python/DEPENDENCIAS.txt", notices)
        inventory = notices["licenses/python/DEPENDENCIAS.txt"].decode()
        self.assertIn("fastapi==0.141.1", inventory)
        self.assertNotIn("httpx", inventory)
        self.assertTrue(any(k.startswith("licenses/python/fastapi/") for k in notices))

    def test_version_mismatch_rejected(self):
        with TemporaryDirectory() as d:
            p = Path(d) / "requirements.txt"
            p.write_text("fastapi==0.0.0\n")
            with self.assertRaisesRegex(ValueError, "difere do lock"):
                python_notices(p)

    def test_unpinned_rejected(self):
        with TemporaryDirectory() as d:
            p = Path(d) / "requirements.txt"
            p.write_text("fastapi>=0.141.1\n")
            with self.assertRaises(ValueError):
                python_notices(p)
