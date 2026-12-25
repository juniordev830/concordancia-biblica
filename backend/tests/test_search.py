import unittest

import httpx

from backend.main import app, BIBLE_ATTRIBUTION, SUMMARY_ATTRIBUTION
from backend.search import search


class SearchTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")

    async def asyncTearDown(self):
        await self.client.aclose()

    async def test_catalog_matches_edition(self):
        catalog = (await self.client.get("/api/catalog")).json()
        self.assertEqual(catalog["entries"], 31102)
        self.assertEqual(len(catalog["books"]), 66)
        self.assertIn({"book": "João", "testament": "NT"}, catalog["books"])

    async def test_word_and_accent_normalization(self):
        matches = search("oracao", "words", corpus="summaries")
        self.assertEqual(matches, search("ORAÇÃO", "words", corpus="summaries"))
        self.assertTrue(any(row["reference"].startswith("Mateus 6") for row in matches["rows"]))
        self.assertEqual(search("orac", "words", corpus="summaries")["matches"], 0)

    async def test_phrase_mode_and_reverse_order(self):
        self.assertGreater(search("nova aliança", "expression", corpus="summaries")["matches"], 0)
        self.assertEqual(search("aliança nova", "expression", corpus="summaries")["matches"], 0)
        self.assertGreater(search("aliança nova", "words", corpus="summaries")["matches"], 0)

    async def test_reference_only_and_filters(self):
        request = await self.client.get("/api/search", params={"q": "Joao 15:8", "book": "João", "testament": "NT"})
        rows = request.json()
        self.assertEqual(rows["matches"], 1)
        self.assertEqual(rows["rows"][0]["match"], "reference")
        self.assertEqual(rows["occurrences"], 0)
        self.assertEqual(search("nova aliança", "expression", testament="NT", corpus="summaries")["matches"], 0)

    async def test_filtered_pages_keep_original_order_and_totals(self):
        unfiltered = search("João 15", "words", limit=100)
        expected = [row for row in unfiltered["rows"] if row["book"] == "João"]
        found = search("João 15", "words", book="João", testament="NT", page=2, limit=3)
        self.assertEqual(found["rows"], expected[3:6])
        self.assertEqual(found["matches"], len(expected))
        self.assertEqual(found["occurrences"], sum(row["occurrences"] for row in expected))
        self.assertEqual(
            search("João 15", "words", book="João", testament="AT"),
            {"rows": [], "matches": 0, "occurrences": 0},
        )

    async def test_testament_partition_retains_both_corpora(self):
        for corpus in ("bible", "summaries"):
            query = "nova aliança"
            all_results = search(query, "expression", corpus=corpus, limit=100)
            self.assertEqual(len(all_results["rows"]), all_results["matches"])
            for testament in ("AT", "NT"):
                with self.subTest(corpus=corpus, testament=testament):
                    expected = [row for row in all_results["rows"] if row["testament"] == testament]
                    actual = search(query, "expression", testament=testament, corpus=corpus, limit=100)
                    self.assertEqual(actual["rows"], expected)
                    self.assertEqual(actual["matches"], len(expected))
                    self.assertEqual(actual["occurrences"], sum(row["occurrences"] for row in expected))

    async def test_search_validation(self):
        for params in ({}, {"q": "++"}, {"q": "fé", "mode": "invalid"}, {"q": "fé", "book": "Inventado"}, {"q": "fé", "limit": 101}):
            with self.subTest(params=params):
                self.assertEqual((await self.client.get("/api/search", params=params)).status_code, 422)

    async def test_openapi_and_count_are_consistent(self):
        self.assertIn("/api/search", (await self.client.get("/openapi.json")).json()["paths"])
        found = (await self.client.get("/api/search", params={"q": "Deus", "testament": "AT", "corpus": "summaries"})).json()
        self.assertGreater(found["matches"], 0)
        self.assertEqual(found["matches"], len(found["rows"]))
        self.assertEqual(found["occurrences"], sum(item["occurrences"] for item in found["rows"]))

    async def test_attribution_matches_corpus(self):
        for corpus, attribution in (("bible", BIBLE_ATTRIBUTION), ("summaries", SUMMARY_ATTRIBUTION)):
            for endpoint in ("/api/catalog", "/api/search"):
                response = await self.client.get(endpoint, params={"q": "oração", "corpus": corpus})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["attribution"], attribution)
        self.assertIn("https://creativecommons.org/licenses/by/3.0/br/", BIBLE_ATTRIBUTION)
        self.assertIn("porbr2018", BIBLE_ATTRIBUTION)

    async def test_empty_results(self):
        self.assertEqual((await self.client.get("/api/search", params={"q": "inexistente"})).json(),
                         {"rows": [], "matches": 0, "occurrences": 0, "attribution": BIBLE_ATTRIBUTION})

    async def test_pagination_keeps_counts_and_order(self):
        first = search("João 15", "words", page=1, limit=2)
        second = search("João 15", "words", page=2, limit=2)
        self.assertEqual(first["matches"], 27)
        self.assertEqual(second["matches"], 27)
        self.assertEqual(first["rows"][0]["reference"], "João 15:1")
        self.assertEqual(second["rows"][0]["reference"], "João 15:3")


if __name__ == "__main__":
    unittest.main()
