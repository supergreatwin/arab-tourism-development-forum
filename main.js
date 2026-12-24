const root = document.documentElement;
const menu = document.querySelector('#menu');
const toggle = document.querySelector('#toggle');
const theme = document.querySelector('#theme');
const language = document.querySelector('#language');
const target = language.getAttribute('href');
const appearanceStatus = document.getElementById('appearance-status');

function applyTheme(dark) {
  root.classList.toggle('dark', dark);
  theme.setAttribute('aria-pressed', String(dark));
  document.querySelector('meta[name="theme-color"]').content = dark ? '#000000' : '#F1F0EB';
}
try { applyTheme(localStorage.getItem('forum-appearance') === 'dark'); } catch { /* Private browsing */ }
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let themeTimer;
function switchTheme(dark) {
  if (dark === root.classList.contains('dark') || reducedMotion.matches) return applyTheme(dark);
  if (document.startViewTransition && document.visibilityState === 'visible') {
    // Expand from the round switch, keeping both themes at full contrast.
    const { left, top, width, height } = theme.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty('--switch-x', x + 'px');
    root.style.setProperty('--switch-y', y + 'px');
    root.style.setProperty('--switch-radius', Math.ceil(radius) + 'px');
    document.startViewTransition(() => applyTheme(dark));
    return;
  }
  root.classList.add('switching');
  clearTimeout(themeTimer);
  applyTheme(dark);
  themeTimer = setTimeout(() => root.classList.remove('switching'), 600);
}
theme.addEventListener('click', () => {
  if (appearanceStatus) appearanceStatus.textContent = '';
  const dark = !root.classList.contains('dark');
  switchTheme(dark);
  try { localStorage.setItem('forum-appearance', dark ? 'dark' : 'light'); } catch { /* Optional preference */ }
});

const clearAppearance = document.getElementById('clear-appearance');
if (clearAppearance && appearanceStatus) {
  const ar = root.lang === 'ar';
  clearAppearance.hidden = false;
  clearAppearance.addEventListener('click', () => {
    try {
      localStorage.removeItem('forum-appearance');
      switchTheme(false);
      appearanceStatus.textContent = ar
        ? 'لا يوجد الآن تفضيل محفوظ. المظهر الفاتح مفعّل.'
        : 'No appearance preference is saved. Light mode is active.';
    } catch {
      switchTheme(false);
      appearanceStatus.textContent = ar
        ? 'تعذّر الوصول إلى التخزين المحلي. يمكنك مسح بيانات الموقع من إعدادات المتصفّح.'
        : 'Browser storage is unavailable. You can clear site data in your browser settings.';
    }
  });
}

const header = document.querySelector('header');
const primaryNav = header.querySelector('.nav');
const sponsorLinks = [...primaryNav.querySelectorAll('.nav-sponsorship, .nav-sponsors')];
const compactHeader = matchMedia('(max-width: 600px)');
function arrangeLinks() {
  setMenu(false);
  if (compactHeader.matches) menu.prepend(...sponsorLinks);
  else primaryNav.append(...sponsorLinks);
}
compactHeader.addEventListener('change', arrangeLinks);
arrangeLinks();
function updateGlass() {
  header.classList.toggle('scrolled', window.scrollY > 12);
}
window.addEventListener('scroll', updateGlass, { passive: true });
updateGlass();
function setMenu(open, focusToggle = false) {
  menu.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  if (open) menu.querySelector('a').focus({ preventScroll: true });
  else if (focusToggle) toggle.focus({ preventScroll: true });
}
toggle.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) setMenu(false, true);
});
function dismiss(event) {
  if (!menu.hidden && !menu.contains(event.target) && !toggle.contains(event.target)) setMenu(false);
}
document.addEventListener('pointerdown', dismiss);
document.addEventListener('focusin', dismiss);
window.addEventListener('pageshow', event => {
  if (event.persisted && !reducedMotion.matches) {
    const arrival = document.querySelector('.arrival');
    arrival.replaceWith(arrival.cloneNode(true));
  }
  updateGlass();
  setMenu(false);
  try { applyTheme(localStorage.getItem('forum-appearance') === 'dark'); } catch {}
});
window.addEventListener('storage', event => {
  if (event.key === 'forum-appearance') {
    if (appearanceStatus) appearanceStatus.textContent = '';
    switchTheme(event.newValue === 'dark');
  }
});

const viewer = document.querySelector('dialog');
if (viewer) {
  const enlargement = viewer.querySelector('.enlargement');
  for (const print of document.querySelectorAll('.print')) {
    print.addEventListener('click', () => {
      const picture = print.cloneNode(true);
      const image = document.createElement('div');
      image.className = picture.className;
      image.setAttribute('role', 'img');
      image.setAttribute('aria-label', print.getAttribute('aria-label').split(/[,،] /).slice(1).join(' '));
      image.append(...picture.childNodes);
      enlargement.replaceChildren(image);
      viewer.showModal();
    });
  }
  viewer.addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => enlargement.replaceChildren());
} else {
  const sections = [...document.querySelectorAll('main > section,footer')];
  const selected = document.getElementById(location.hash.slice(1));
  if (selected?.matches('details')) selected.open = true;
  window.addEventListener('hashchange', () => {
    const linked = document.getElementById(location.hash.slice(1));
    if (linked?.matches('details')) linked.open = true;
  });
  function syncSection() {
    const top = window.innerHeight * 0.32;
    const section = sections.filter(el => el.id && el.getBoundingClientRect().top <= top).pop();
    const topic = [...document.querySelectorAll('details[open]')].find(el => {
      const bounds = el.getBoundingClientRect();
      if (el.name === 'forum-track' || el.closest('.track-list')) {
        if (el.id === 'attendance' && !location.hash && window.scrollY < 65) return false;
        return bounds.bottom > header.offsetHeight && bounds.top < window.innerHeight;
      }
      return bounds.top >= 0 && bounds.top < window.innerHeight / 2;
    });
    const id = topic?.id || (window.scrollY > 65 && section?.id);
    language.href = target + (id ? '#' + id : '');
  }
  window.addEventListener('scroll', syncSection, { passive: true });
  document.addEventListener('toggle', syncSection, true);
  syncSection();
}
