import sys
import unittest
import json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from social_sources import actor_input, normalize_posts, search_social

class SocialTests(unittest.TestCase):
    def test_input(self):
        p=actor_input("Great Dane", ["Gran Danés","Dogo alemán"], "Puebla","Puebla","mx","both")
        self.assertEqual(p["searchType"], "posts")
        self.assertEqual(p["resultsLimit"],40)
        self.assertTrue(any("Gran Danés en adopción" in q for q in p["categories"]))
        self.assertTrue(any("en venta" in q for q in p["categories"]))
    def test_post(self):
        d={"postId":"1","url":"https://www.facebook.com/example/posts/123","text":"Pug en adopción Mexicali, Baja California","time":"2026-12-01T00:00:00Z","media":[{"image":{"uri":"https://scontent.example.org/p.jpg"}}]}
        rows=normalize_posts([d,d,{"url":"https://www.facebook.com/search/top?q=pug","text":"Pug"},{}],"both")
        self.assertEqual(len(rows),2)
        self.assertEqual(rows[0]["thumbnail"],"https://scontent.example.org/p.jpg")
        self.assertEqual(rows[0]["date"],"2026-12-01")
        self.assertEqual({x["_mode"] for x in rows},{"sale","adoption"})
        self.assertNotIn("México", rows[0]["snippet"])
    def test_request(self):
        class Response:
            def __enter__(self): return self
            def __exit__(self,*args): pass
            def read(self,*args): return b"[]"
        def fake(req,timeout):
            self.assertIn("maxTotalChargeUsd=0.3",req.full_url)
            self.assertEqual(req.get_header("Authorization"),"Bearer test")
            self.assertNotIn("token=",req.full_url)
            self.assertEqual(json.loads(req.data)["searchType"],"posts")
            return Response()
        self.assertEqual(search_social("Pug",[],"Mexicali","Baja California","mx","both","test",fake)["received"],0)

if __name__=="__main__":
    unittest.main()
