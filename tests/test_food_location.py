"""Tests de localización de ofertas sin consumir cuota de SerpApi."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlparse, parse_qs
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from update_prices import shopping

class FoodLocationTest(unittest.TestCase):
    def test_city_state_country(self):
        for country, city, state, name in [
            ("mx", "Mexicali", "Baja California", "Mexico"),
            ("mx", "Guadalajara", "Jalisco", "Mexico"),
            ("us", "San Diego", "California", "United States"),
            ("br", "Campinas", "São Paulo", "Brazil"),
        ]:
            with self.subTest(city=city), patch("update_prices.request_json", return_value={}) as get:
                self.assertEqual(shopping("dog food", "test", country=country, city=city, state=state), [])
                params = parse_qs(urlparse(get.call_args.args[0]).query)
                self.assertEqual(params["location"], [f"{city}, {state}, {name}"])
                self.assertEqual(params["gl"], [country])

    def test_national_reference(self):
        with patch("update_prices.request_json", return_value={}) as get:
            shopping("dog food", "test")
            self.assertNotIn("location", parse_qs(urlparse(get.call_args.args[0]).query))

if __name__ == "__main__":
    unittest.main()
