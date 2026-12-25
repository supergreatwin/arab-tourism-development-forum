"""Check a CASA Pages build and its live HTTP behaviour, without following redirects."""
from html.parser import HTMLParser
from http.client import HTTPConnection, HTTPSConnection
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
HOST = urlsplit(sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8792')
local = HOST.scheme == 'http' and HOST.hostname in ('127.0.0.1', 'localhost')
if not local and not (HOST.scheme == 'https' and re.fullmatch(
        r'([a-z0-9-]+\.)?casaforum2027(-[a-z0-9]+)?\.pages\.dev', HOST.netloc)):
    raise SystemExit('Use loopback or the assigned CASA Pages origin')
if HOST.path not in ('', '/') or HOST.username or HOST.query or HOST.fragment:
    raise SystemExit('Expected the origin only')


def get(route, code=200, location=None):
    conn = (HTTPConnection if local else HTTPSConnection)(HOST.hostname, HOST.port, timeout=15)
    try:
        conn.request('GET', route)
        response = conn.getresponse()
        data = response.read()
        assert response.status == code, (route, response.status, code)
        if location:
            assert response.getheader('Location') in [location, f'{HOST.scheme}://{HOST.netloc}{location}'], route
        elif code == 200:
            csp = response.getheader('Content-Security-Policy', '')
            for part in ["default-src 'none'", "frame-ancestors 'none'", "form-action 'none'", "script-src 'self' 'sha256-"]:
                assert part in csp and 'unsafe-' not in csp, (route, csp)
            assert response.getheader('X-Content-Type-Options') == 'nosniff', route
            assert response.getheader('Referrer-Policy') == 'no-referrer', route
            assert 'noindex' in response.getheader('X-Robots-Tag', ''), route
        return data
    finally:
        conn.close()


class Page(HTMLParser):
    def __init__(self, data):
        super().__init__()
        self.ids, self.links, self.canonical = set(), [], []
        self.feed(data.decode())
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            assert a['id'] not in self.ids
            self.ids.add(a['id'])
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonical.append(a['href'])
        if tag == 'script' and 'src' in a:
            assert a['src'].split('?')[0] == 'main.js'
        assert tag not in ['iframe','object','embed'] and 'formaction' not in a
        if tag == 'form':
            assert a.get('id') == 'mail-draft' and a.get('method') == 'dialog' and 'action' not in a
        self.links.extend(a[k] for k in ('src', 'srcset', 'href') if k in a)


def verify():
    pages = {}
    assets = set((ROOT / 'cloudflare/assets.txt').read_text().splitlines())
    assets.update(['styles.css', 'main.js', 'robots.txt'])
    html = {f.name for f in ROOT.glob('*.html')} - {'sponsors.html', 'sponsors-en.html'}
    expected = assets | html | {'404.html', '_redirects', '_headers'}
    actual = {str(x.relative_to(DIST)) for x in DIST.rglob('*') if x.is_file()}
    assert actual == expected, actual ^ expected
    for filename in sorted(html):
        route = '/' if filename == 'index.html' else '/' + filename[:-5]
        data = get(route)
        assert data == (DIST / filename).read_bytes(), route
        pages[route] = Page(data)
        assert ('mail-draft' in pages[route].ids) == route.startswith(('/enquiry', '/newsletter'))
        assert pages[route].canonical == [route], route
        assert b'noindex,nofollow' in data and b'github.io' not in data
        if route.startswith(('/privacy','/cookies')):
            assert b'Cloudflare' in data and b'GitHub' not in data
        get('/' + filename, 308, route)
    links = 0
    for route, page in pages.items():
        for url in page.links:
            parts = urlsplit(url)
            if parts.scheme in ('https', 'mailto'):
                continue
            assert not parts.scheme and not parts.netloc
            dest = parts.path or route
            assert dest in pages or dest in assets, (route, url)
            if parts.fragment:
                assert parts.fragment in pages[dest].ids, (route, url)
            links += 1
    for name in sorted(assets):
        assert get('/'+name) == (DIST / name).read_bytes(), name
        if name.startswith('assets/'):
            assert (ROOT / name).read_bytes() == (DIST / name).read_bytes(), name
    for suffix in ('', '-en'):
        for ending in ('', '/', '.html'):
            get('/sponsors'+suffix+ending, 301, '/sponsorship'+suffix+'#sponsors')
    for path in ('/missing/page','/admin','/portal/api/paid/read','/README.md','/IMPLEMENTATION_STATUS.md','/tests/browser.cjs'):
        page = get(path, 404)
        assert b'Page not found' in page and 'الصفحة غير موجودة'.encode() in page
    print(f'PASS {len(pages)} pages, {len(assets)} resources, {links} local references, '
          f'{len(pages)} clean URL redirects, 6 sponsor redirects, 6 bilingual 404s and preview headers')


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Remove -O to run the assertions')
    verify()
