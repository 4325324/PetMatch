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
    def test_local_channels(self):
        called = []
        def fake(*args):
            called.append(args[-1])
            return {"results":[{"url":"https://example.com/"+args[-1]}],"next_start":None}
        r=search_all_sources("Pug","Tijuana","mx","adoption","test",city="Tijuana",state="Baja California",fetch_page=fake)
        self.assertEqual(set(called),{"web","facebook","classifieds","maps","vet_maps","individuals"})
        self.assertEqual(len(r["results"]),6)
    def test_merge_and_partial_failure(self):
        def fake(*args):
            channel=args[-1]
            if channel=="facebook":
                raise ValueError("Cuota de SerpApi alcanzada")
            return {"results":[{"url":"https://example.com/1"},{"url":"https://example.com/"+channel}],"next_start":10}
        r=search_all_sources("Pug","","mx","sale","test",fetch_page=fake)
        self.assertEqual(len(r["results"]),8)
        self.assertEqual(r["next_start"],10)
        self.assertEqual(len(r["errors"]),1)
    def test_regional_and_individual_queries(self):
        for mode in ("sale", "adoption"):
            called = []
            def fake(*args):
                called.append(args[-1])
                return {"results":[{"url":"https://example.com/"+args[-1]}],"next_start":None}
            search_all_sources("Beagle","","mx",mode,"test",fetch_page=fake)
            self.assertEqual(set(called), {"web","facebook","classifieds","individuals","regional_north","regional_centre","regional_south","maps"})
            q = publication_params("Beagle","","mx",mode,"test",channel="regional_north")
            self.assertIn("Mexicali",q["q"])
            self.assertIn("Monterrey",q["q"])
            self.assertEqual(q["tbs"],"qdr:m3")
            q = publication_params("Beagle","","mx",mode,"test",channel="individuals")
            self.assertIn("site:adoptist.com/listing/" if mode=="adoption" else "site:petzlover.com/mx/",q["q"])
if __name__=="__main__":
    unittest.main()
