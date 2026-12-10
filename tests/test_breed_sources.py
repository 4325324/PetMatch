"""Pruebas locales de transporte, sin claves reales ni consumo de cuota."""
import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import breed_sources as s

class SourceTests(unittest.TestCase):
    def setUp(self):
        s.NINJAS_REQUESTS.clear()
        self.env = patch.dict(os.environ, {"THE_DOG_API_KEY":"dummy-dog", "API_NINJAS_KEY":"dummy-ninjas"})
        self.env.start()
        self.addCleanup(self.env.stop)
    def test_keys(self):
        self.assertEqual(s.key_status(), {"dog":True,"ninjas":True})
    def test_no_key(self):
        with patch.dict(os.environ, {"API_NINJAS_KEY":""}):
            self.assertEqual(s.lookup_breed("ninjas","Pug",lambda *args:self.fail("unexpected request")),{"status":"no_key"})
    def test_exact_match(self):
        def get(url, header, key):
            self.assertIn("name=Pug", url)
            self.assertEqual(header,"X-Api-Key")
            self.assertEqual(key,"dummy-ninjas")
            return [{"name":"Puggle","energy":5},{"name":"Pug","energy":2,"api_key":"secret"}]
        self.assertEqual(s.lookup_breed("ninjas","Pug",get),{"status":"ok","record":{"name":"Pug","energy":2}})
    def test_no_fuzzy(self):
        self.assertEqual(s.lookup_breed("dog","Pug",lambda *args:[{"name":"Puggle"}])["status"],"not_found")
    def test_ambiguous(self):
        self.assertEqual(s.lookup_breed("dog","Pug",lambda *args:[{"name":"Pug"},{"name":"PUG"}])["status"],"ambiguous")
    def test_provider_selection(self):
        with patch.object(s,"lookup_breed",return_value={"status":"ok"}) as lookup:
            self.assertEqual(s.lookup_all("Pug",["dog"]),{"dog":{"status":"ok"}})
            lookup.assert_called_once_with("dog","Pug")
    def test_http_errors(self):
        for code,expected in [(401,"denied"),(403,"denied"),(429,"quota"),(500,"unavailable")]:
            def get(*args):
                raise HTTPError("https://example.invalid",code,"test",{},None)
            self.assertEqual(s.lookup_breed("dog","Pug",get)["status"],expected)
    def test_rate_limit(self):
        for _ in range(100):
            self.assertEqual(s.lookup_breed("ninjas","Pug",lambda *args:[{"name":"Pug"}])["status"],"ok")
        self.assertEqual(s.lookup_breed("ninjas","Pug",lambda *args:self.fail("quota bypass"))["status"],"quota")

if __name__ == "__main__":
    unittest.main()
