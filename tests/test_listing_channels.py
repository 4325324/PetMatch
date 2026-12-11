import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from listing_sources import publication_params, search_all_sources

class ListingChannels(unittest.TestCase):
    def test_queries(self):
        for mode in ("sale", "adoption"):
            for breed in ("Pug", "Beagle", "Great Dane", "Akita"):
                q=publication_params(breed,"","mx",mode,"test",aliases=("Dogo alemán",) if breed=="Great Dane" else (),channel="facebook")["q"]
                self.assertIn("site:facebook.com",q)
                self.assertIn(breed,q)
    def test_merge_and_partial_failure(self):
        def fake(*args):
            channel=args[-1]
            if channel=="facebook":
                raise ValueError("Cuota de SerpApi alcanzada")
            return {"results":[{"url":"https://example.com/1"},{"url":"https://example.com/"+channel}],"next_start":10}
        r=search_all_sources("Pug","","mx","sale","test",fetch_page=fake)
        self.assertEqual(len(r["results"]),3)
        self.assertEqual(r["next_start"],10)
        self.assertEqual(len(r["errors"]),1)
if __name__=="__main__":
    unittest.main()
