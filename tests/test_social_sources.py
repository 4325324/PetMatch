import sys
import unittest
import json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from social_sources import actor_input, normalize_posts, search_social

class SocialTests(unittest.TestCase):
    def test_input(self):
        p=actor_input("Great Dane", ["Gran Danés","Dogo alemán"], "Puebla","Puebla","mx","both")
        self.assertEqual(p["sortBy"], "recent")
        self.assertEqual(p["startDate"], "90 days")
        self.assertEqual(p["maxPosts"],40)
        self.assertTrue(any("Gran Danés en adopción" in q for q in p["searchQueries"]))
        self.assertTrue(any("en venta" in q for q in p["searchQueries"]))
    def test_post(self):
        d={"postId":"1","url":"https://www.facebook.com/example/posts/123","text":"Pug en adopción Mexicali, Baja California","time":"2026-12-01T00:00:00Z","media":[{"image":{"uri":"https://scontent.example.org/p.jpg"}}]}
        rows=normalize_posts([d,d,{"url":"https://www.facebook.com/search/top?q=pug","text":"Pug"},{}],"both")
        self.assertEqual(len(rows),2)
        self.assertEqual(rows[0]["thumbnail"],"https://scontent.example.org/p.jpg")
        self.assertEqual(rows[0]["date"],"2026-12-01")
        self.assertEqual({x["_mode"] for x in rows},{"sale","adoption"})
        self.assertNotIn("México", rows[0]["snippet"])
    def test_recent_format(self):
        rows=normalize_posts([{"type":"coverage","stopReason":"end_of_results"},{"type":"post","url":"https://www.facebook.com/x/posts/1","text":"Pug en venta","createdAt":"2026-11-01T01:00:00Z"},{"type":"post","url":"https://www.facebook.com/x/posts/2","text":"Pug en venta","createdAt":"2026-12-08T01:00:00Z","media":[{"imageUrl":"https://example.org/dog.jpg"}]}],"sale")
        self.assertEqual(len(rows),2)
        self.assertEqual(rows[0]["date"],"2026-12-08")
        self.assertEqual(rows[0]["thumbnail"],"https://example.org/dog.jpg")
    def test_request(self):
        class Response:
            def __enter__(self): return self
            def __exit__(self,*args): pass
            def read(self,*args): return b"[]"
        def fake(req,timeout):
            self.assertIn("maxTotalChargeUsd=0.3",req.full_url)
            self.assertEqual(req.get_header("Authorization"),"Bearer test")
            self.assertNotIn("token=",req.full_url)
            self.assertEqual(json.loads(req.data)["sortBy"],"recent")
            return Response()
        self.assertEqual(search_social("Pug",[],"Mexicali","Baja California","mx","both","test",fake)["received"],0)

if __name__=="__main__":
    unittest.main()
