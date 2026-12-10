import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from build_knowledge import collect, build, valid_snapshot

def row(i):
    return {"id":str(i),"attributes":{"name":"Fixture "+str(i)}}

class KnowledgeTests(unittest.TestCase):
    def test_single_page(self):
        x=collect(lambda p:{"data":[row(1),row(2)],"meta":{"pagination":{"records":2}}})
        self.assertEqual(x["count"],2)

    def test_links_and_string_numbers(self):
        def get(p):
            return {"data":[row(p)],"meta":{"pagination":{"records":"2"}},"links":{"current":"https://dogapi.dog/api/v2/breeds?page%5Bnumber%5D="+str(p),"last":"https://dogapi.dog/api/v2/breeds?page%5Bnumber%5D=2","next":"https://dogapi.dog/api/v2/breeds?page%5Bnumber%5D=2" if p==1 else None}}
        self.assertEqual(collect(get)["count"],2)

    def test_duplicate_rejected(self):
        with self.assertRaisesRegex(ValueError,"duplicada"):
            collect(lambda p:{"data":[row(1)],"meta":{"pagination":{"records":2,"current":p}}})

    def test_missing_total_rejected(self):
        with self.assertRaisesRegex(ValueError,"no declaró"):
            collect(lambda p:{"data":[row(1)]})

    def test_old_snapshot_preserved(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"knowledge.json"
            build(path,lambda p:{"data":[row(1)],"meta":{"pagination":{"records":1}}})
            before=path.read_bytes()
            self.assertTrue(valid_snapshot(path))
            with self.assertRaises(ValueError):
                build(path,lambda p:{"data":[]})
            self.assertEqual(before,path.read_bytes())

if __name__=="__main__":
    unittest.main()
