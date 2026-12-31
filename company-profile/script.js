const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
document.documentElement.classList.add('js');

// Kepala halaman: bening di atas langit, putih tembus pandang setelahnya
const top_ = $('.top');
const nav = $('#nav');
const links = $$('a', nav);
const sections = links.map((a) => $(a.hash));
let queued = false;
function onScroll() {
  queued = false;
  top_.classList.toggle('solid', scrollY > 40);
  let now = -1;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.4) now = i; });
  links.forEach((a, i) => (i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
}
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

const menu = $('.menu');
const setMenu = (open) => {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? 'Tutup' : 'Menu';
};
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
document.addEventListener('click', (e) => { if (!menu.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
});

// Animasi muncul saat digulir. Tanpa JavaScript atau bila pengguna meminta gerak dikurangi, semua langsung tampil.
if (!calm.matches) {
  const groups = ['.videos .head > *', '.vgrid', '#fasilitas .head > *', '.gallery a', '.statement', '.prose p', '.facts div',
    '.vision > div > *:not(ul)', '.vision li', '.adv h2', '.acc details', '.dest h2, .dest li', '.contact h2, .sentence, form .btn', 'address > div'];
  const seen = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.style.transitionDelay = `${Math.min(i, 5) * 90}ms`;
      e.target.classList.add('shown');
      seen.unobserve(e.target);
      setTimeout(() => { e.target.classList.remove('reveal', 'shown'); e.target.style.transitionDelay = ''; }, 2200);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  groups.forEach((g) => $$(g).forEach((el) => {
    if (el.getBoundingClientRect().top < innerHeight) return; // sudah terlihat: jangan disembunyikan
    el.classList.add('reveal');
    seen.observe(el);
  }));
}

// Keunggulan: foto berganti sesuai butir yang dibuka
const stage = $('.stage');
$$('.acc details').forEach((d) => d.addEventListener('toggle', () => {
  if (!d.open || stage.lastElementChild.getAttribute('src') === d.dataset.photo) return;
  const img = new Image();
  img.alt = '';
  img.className = 'in';
  img.src = d.dataset.photo;
  stage.append(img);
  while (stage.children.length > 2) stage.firstElementChild.remove();
}));

// Negara tujuan: nama yang disorot mengganti foto latar
const countries = $$('.dest button');
const views = $$('.photos img');
const pick = (n) => {
  countries.forEach((b, i) => b.setAttribute('aria-pressed', i === n));
  views.forEach((v, i) => v.classList.toggle('on', i === n));
};
countries.forEach((b, i) => {
  b.addEventListener('click', () => pick(i));
  b.addEventListener('focus', () => pick(i));
  b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pick(i); });
});
// Muat keempat foto begitu bagian ini mendekat, supaya pergantiannya mulus
new IntersectionObserver((entries, io) => {
  if (entries.some((e) => e.isIntersecting)) { views.forEach((v) => { v.loading = 'eager'; }); io.disconnect(); }
}, { rootMargin: '600px' }).observe($('.dest'));

// Galeri
const photos = $$('.gallery a');
const box = $('#lightbox');
let current = 0;
function show(n) {
  current = (n + photos.length) % photos.length;
  const { alt } = $('img', photos[current]);
  $('img', box).src = photos[current].href;
  $('img', box).alt = alt;
  $('p', box).textContent = alt;
}
const plain = (e) => !(e.ctrlKey || e.metaKey || e.shiftKey);
photos.forEach((p, i) => p.addEventListener('click', (e) => {
  if (!plain(e)) return;
  e.preventDefault();
  show(i);
  box.showModal();
}));
$$('[data-step]', box).forEach((b) => b.addEventListener('click', () => show(current + Number(b.dataset.step))));
box.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') show(current - 1);
  if (e.key === 'ArrowRight') show(current + 1);
});

// Deretan video
const rail = $('.vgrid');
const arrows = $$('.arrows [data-dir]');
$('.arrows').hidden = false;
const sync = () => {
  arrows[0].disabled = rail.scrollLeft < 4;
  arrows[1].disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 4;
};
arrows.forEach((b) => b.addEventListener('click', () => {
  const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
  const count = Math.max(1, Math.floor(rail.clientWidth / step) - 1);
  rail.scrollBy({ left: step * count * b.dataset.dir, behavior: calm.matches ? 'auto' : 'smooth' });
}));
rail.addEventListener('scroll', sync, { passive: true });
addEventListener('resize', sync);
sync();

// Video baru dimuat dari TikTok setelah diklik. Tanpa JavaScript, tautan membuka TikTok.
const player = $('#player');
const frame = $('.frame', player);
$$('[data-video]').forEach((link) => link.addEventListener('click', (e) => {
  if (!plain(e)) return;
  e.preventDefault();
  const title = $('.vtitle', link).textContent;
  const iframe = document.createElement('iframe');
  iframe.src = `https://www.tiktok.com/player/v1/${link.dataset.video}?autoplay=1&rel=0`;
  iframe.title = title;
  iframe.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
  iframe.allowFullscreen = true;
  frame.replaceChildren(iframe);
  $('#ptitle').textContent = title;
  $('#plink').href = link.href;
  player.showModal();
  refresh();
}));
player.addEventListener('close', () => { frame.replaceChildren(); refresh(); }); // hentikan video
[box, player].forEach((d) => {
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  $('[data-close]', d).addEventListener('click', () => d.close());
});

// Putar otomatis tanpa suara, satu video setiap kali, hanya saat bagian video terlihat.
// Sampul baru diganti setelah TikTok melaporkan videonya benar-benar berputar.
const cards = $$('.vgrid .video');
const toggle = $('.autoplay');
let auto = !calm.matches && !navigator.connection?.saveData;
let onScreen = false;
let active = -1;
let live = null;
let watchdog = 0;
let misses = 0;
function stopLive() {
  clearTimeout(watchdog);
  live?.remove();
  live = null;
}
function playCard(i) {
  stopLive();
  active = i;
  live = document.createElement('iframe');
  live.className = 'live';
  live.tabIndex = -1;
  live.setAttribute('aria-hidden', 'true');
  live.allow = 'autoplay; encrypted-media';
  live.src = `https://www.tiktok.com/player/v1/${cards[i].dataset.video}?autoplay=1&muted=1&controls=0&description=0&music_info=0&rel=0`;
  $('.cover', cards[i]).append(live);
  watchdog = setTimeout(() => { misses += 1; next(); }, 12000);
}
function fits(card) {
  const r = card.getBoundingClientRect();
  return r.left >= -8 && r.right <= innerWidth + 8;
}
function next() {
  stopLive();
  if (misses >= 2) return; // TikTok sedang tidak mengizinkan pemutaran: biarkan sampul
  active = (active + 1) % cards.length;
  const li = cards[active].parentElement;
  if (!fits(li)) rail.scrollTo({ left: li.offsetLeft - rail.children[0].offsetLeft, behavior: 'smooth' });
  refresh(true);
}
function refresh(keep) {
  toggle.textContent = auto ? 'Hentikan putar otomatis' : 'Putar otomatis';
  if (!auto || !onScreen || player.open || document.hidden) { stopLive(); return; }
  if (live || misses >= 2) return;
  if (!keep && (active < 0 || !fits(cards[active]))) active = Math.max(0, cards.findIndex(fits));
  playCard(active);
}
addEventListener('message', (e) => {
  if (!live || e.origin !== 'https://www.tiktok.com' || e.source !== live.contentWindow) return;
  let d = e.data;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return; } }
  if (d?.type === 'onPlayerError' || d?.type === 'onError') { misses = 2; stopLive(); return; }
  if (d?.type !== 'onStateChange') return;
  if (d.value === 1) { clearTimeout(watchdog); misses = 0; live.classList.add('on'); }
  if (d.value === 0) next();
});
toggle.addEventListener('click', () => { auto = !auto; misses = 0; refresh(); });
document.addEventListener('visibilitychange', () => refresh());
let settle = 0;
rail.addEventListener('scroll', () => {
  clearTimeout(settle);
  settle = setTimeout(() => { if (live && !fits(cards[active])) { stopLive(); refresh(); } }, 400);
}, { passive: true });
new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; refresh(); }, { threshold: 0.35 }).observe(rail);

// Kalimat pertanyaan dibuka sebagai pesan WhatsApp. Data tidak disimpan di situs ini.
const form = $('form');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(form);
  const pesan = `Halo, saya ${d.get('nama').trim()}, ${d.get('peran')}. Saya ingin bertanya tentang ${d.get('hal')} untuk ${d.get('negara')}.`;
  window.open(`${form.action}?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener');
});
