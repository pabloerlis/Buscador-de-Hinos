import tempfile, unittest, zipfile
from pathlib import Path
from lab_bundle import build, REQUIRED, native_fingerprint

class LabBundleTest(unittest.TestCase):
    def test_pack_and_exclude_private(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); assets=root/'assets'; assets.mkdir()
            for name in REQUIRED | {'colecao.json','model.onnx','index.json','tokenizer.json'}: (assets/name).write_text('fixture')
            out=root/'out'; build(out,'a'*40,assets)
            with zipfile.ZipFile(out/'bundle.zip') as z: self.assertEqual(set(z.namelist()),REQUIRED)
            self.assertIn('native='+native_fingerprint(),(out/'manifest.properties').read_text())
            (assets/'app.js').unlink()
            with self.assertRaises(ValueError): build(out,'b'*40,assets)
    def test_fingerprint_ignores_web_only(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); p=root/'app/src/main/assets'; p.mkdir(parents=True)
            a=native_fingerprint(root); (p/'app.js').write_text('changed'); self.assertEqual(a,native_fingerprint(root))
            (p/'harrier-conformance.json').write_text('native fixture'); self.assertNotEqual(a,native_fingerprint(root))
