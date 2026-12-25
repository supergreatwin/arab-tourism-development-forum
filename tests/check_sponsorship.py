"""Source regression check for the bilingual sponsorship consolidation.
Run from the repository root: python3 tests/check_sponsorship.py
No packages required; this is not a substitute for browser QA.
"""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from collections import Counter

ROOT = Path(__file__).resolve().parents[1]
LEGACY = {"sponsors.html", "sponsors-en.html"}

class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.tags = []
        self.feed(source)
    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
    def attrs(self, tag):
        return [a for t, a in self.tags if t == tag]
    def ids(self):
        return [a["id"] for _, a in self.tags if "id" in a]

pages = {p.name: Page(p.read_text(encoding="utf-8")) for p in ROOT.glob("*.html")}
assert len(pages) >= 22, "Baseline bilingual pages must be retained"
for name, doc in pages.items():
    ids = doc.ids()
    assert all(n == 1 for n in Counter(ids).values()), (name, "duplicate IDs")
    expected = "sponsorship-en.html" if name.endswith("-en.html") or name == "en.html" else "sponsorship.html"
    if name in LEGACY:
        assert [a["content"] for a in doc.attrs("meta") if a.get("http-equiv", "").lower() == "refresh"] == [f"0; url={expected}#sponsors"]
        assert any(a.get("rel") == "canonical" and a["href"].endswith(expected) for a in doc.attrs("link"))
        assert [a["href"] for a in doc.attrs("a")] == [f"{expected}#sponsors"]
    else:
        nav = [a for a in doc.attrs("a") if "nav-sponsorship" in a.get("class", "").split()]
        assert len(nav) == 1 and nav[0]["href"] == expected, (name, "canonical navigation")
        assert not any("nav-sponsors" in a.get("class", "").split() for a in doc.attrs("a"))
        assert not any(urlsplit(a.get("href", "")).path in LEGACY for a in doc.attrs("a"))
    for _, a in doc.tags:
        for attr in ("href", "src", "srcset"):
            if attr not in a:
                continue
            url = urlsplit(a[attr])
            if url.scheme or url.netloc:
                continue
            target = ROOT / (url.path or name)
            assert target.exists(), (name, a[attr], "missing local target")
            if url.fragment and target.name in pages:
                assert url.fragment in pages[target.name].ids(), (name, a[attr], "missing fragment")

for name in ("sponsorship.html", "sponsorship-en.html"):
    doc = pages[name]
    assert [a.get("id") for a in doc.attrs("section")] == ["sponsorship", "sponsors"]
    assert len(doc.attrs("h1")) == 1
    assert any(a.get("src") == "assets/atlantic.webp" for a in doc.attrs("img"))
    assert any(a.get("id") == "sponsor-status-title" for a in doc.attrs("h2"))
print(f"PASS: {len(pages)} HTML pages, canonical bilingual navigation, legacy redirects, sponsor content, unique IDs and local asset/link/fragment targets")
