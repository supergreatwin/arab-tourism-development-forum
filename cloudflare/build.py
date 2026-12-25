"""Build only the public, unindexed CASA MVP. No credentials or network needed."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import re
import shutil
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DIST = ROOT / 'dist'
PAGES = ['index', 'en'] + [name + suffix for name in (
    'forum', 'speakers', 'participation', 'requirements', 'subscription',
    'sponsorship', 'newsletter', 'enquiry', 'portal', 'privacy', 'cookies', 'legal') for suffix in ('', '-en')]
THEME = """
    try { if (localStorage.getItem('forum-appearance') === 'dark') document.documentElement.classList.add('dark'); } catch {}
  """
POLICY = 'https://www.cloudflare.com/privacypolicy/'
COOKIES = 'https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/'
HOST_TEXT = {
    'en': f'Cloudflare Pages hosts this site. Cloudflare processes technical information such as your IP address and the page requested to deliver and protect the site. Read <a class="inline" href="{POLICY}">Cloudflare’s privacy policy</a> for details.',
    'ar': f'تستضيف خدمة <bdi>Cloudflare Pages</bdi> هذا الموقع. تعالج الشركة بيانات تقنية مثل عنوان بروتوكول الإنترنت <bdi>(IP)</bdi> والصفحة المطلوبة لعرض الموقع وحمايته. لمزيد من التفاصيل، راجع <a class="inline" href="{POLICY}">سياسة الخصوصية لدى <bdi>Cloudflare</bdi></a>.'
}
COOKIE_TEXT = {
    'en': f'The forum uses no advertising or analytics trackers. Fonts and images load from this site. Cloudflare may use <a class="inline" href="{COOKIES}">security cookies</a> to protect the site against automated traffic.',
    'ar': f'لا يستخدم الملتقى أدوات تحليل الزيارات أو تتبّع الإعلانات. تُحمّل الخطوط والصور من الموقع نفسه. قد تستخدم <bdi>Cloudflare</bdi> <a class="inline" href="{COOKIES}">ملفات تعريف ارتباط أمنية</a> لحماية الموقع من الزيارات الآلية.'
}


def route(name):
    if name not in PAGES:
        raise ValueError(f'Unknown internal page: {name}')
    return '/' if name == 'index' else '/' + name


def render(name):
    source = (ROOT / (name + '.html')).read_text(encoding='utf-8')
    if re.findall(r'<script>(.*?)</script>', source, re.S) != [THEME]:
        raise ValueError(f'Unexpected inline script on {name}')
    lang = 'en' if name.endswith('-en') or name == 'en' else 'ar'
    if name.startswith(('privacy', 'cookies')):
        key, copy = ('hosting', HOST_TEXT) if name.startswith('privacy') else ('cookies', COOKIE_TEXT)
        source, changed = re.subn(r'(<h2 id="' + key + r'-title">.*?</h2>\s*<p>).*?(</p>)',
                                  lambda m: m[1]+copy[lang]+m[2], source)
        if changed != 1:
            raise ValueError('Check hosting disclosures on ' + name)
        source = (source.replace('2026-12-24', '2026-12-25').replace('24 December', '25 December')
                  .replace('٢٤ ديسمبر', '٢٥ ديسمبر'))
    source = re.sub(r'  <link rel="canonical" [^>]+>\n', '', source)
    source = re.sub(r'href="([a-z-]+)\.html(?=["#?])', lambda m: 'href="' + route(m[1]), source)
    source = source.replace('  <title>', f'  <link rel="canonical" href="{route(name)}">\n'
                            '  <meta name="robots" content="noindex,nofollow">\n  <title>')
    forms = re.findall(r'<form\b[^>]*>', source, re.I)
    expected = name.split('-')[0]
    if expected in ('newsletter', 'enquiry'):
        if forms != [f'<form id="mail-draft" data-mode="{expected}" method="dialog" autocomplete="off" hidden>']:
            raise ValueError('Unexpected draft form on ' + name)
    elif forms:
        raise ValueError('Unexpected form on ' + name)
    if any(s in source for s in ['github.io', 'GitHub Pages', '<iframe', 'formaction=']):
        raise ValueError('Review the MVP scope on ' + name)
    return source


def build(out):
    for name in PAGES:
        (out / (name + '.html')).write_text(render(name), encoding='utf-8')
    for path in (HERE / 'assets.txt').read_text().splitlines():
        src = ROOT / path
        if not re.fullmatch(r'assets/(?:[a-z]+/)?[a-z0-9-]+\.(?:jpg|png|webp|svg|woff2|txt)', path) or src.resolve() != src:
            raise ValueError('Unexpected public asset: ' + path)
        (out / path).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, out / path)
    for src in [ROOT / 'styles.css', ROOT / 'main.js', HERE / '404.html', HERE / '_redirects']:
        if src.is_symlink():
            raise ValueError('Unexpected symlink')
        shutil.copyfile(src, out / src.name)
    digest = 'sha256-' + b64encode(sha256(THEME.encode()).digest()).decode()
    headers = (HERE / '_headers').read_text().replace('@APPEARANCE_HASH@', digest)
    (out / '_headers').write_text(headers)
    # Let crawlers see noindex. Blocking robots would hide that directive.
    (out / 'robots.txt').write_text('User-agent: *\nAllow: /\n')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory(prefix='.pages-build-', dir=ROOT) as tmp:
        stage = Path(tmp) / 'public'
        stage.mkdir()
        build(stage)
        if DIST.is_symlink() or (DIST.exists() and not (DIST / '_headers').is_file()):
            raise ValueError('Refusing to replace a non-build directory')
        previous = Path(tmp) / 'previous'
        if DIST.exists():
            DIST.rename(previous)
        try:
            stage.rename(DIST)
        except OSError:
            if previous.exists():
                previous.rename(DIST)
            raise
    print(f'Built {len(PAGES)} bilingual pages plus 404 and static assets in dist/')
