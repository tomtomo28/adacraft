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
  const groups = ['.videos .head > *', '.vgrid', '#fasilitas .head > *', '.gallery a', '.statement', '.prose p', '.cols .facts div',
    '.vision > div > *:not(ul)', '.vision li', '.adv h2', '.acc details', '.dest h2, .dest li', '#daftar h2', '.alur li', '.syarat p, .syarat label', '.legal > h2, .legal .facts div', '.contact h2, .sentence, .contact form .btn', 'address > div'];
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

// Negara tujuan: tautan mengisi pilihan negara pada kalimat pertanyaan
$$('[data-negara]').forEach((a) => a.addEventListener('click', () => { $('[name=negara]').value = a.dataset.negara; }));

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
const form = $('.contact form');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(form);
  const pesan = `Halo, saya ${d.get('nama').trim()}, ${d.get('peran')}. Saya ingin bertanya tentang ${d.get('hal')} untuk ${d.get('negara')}.`;
  window.open(`${form.action}?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener');
});

// Daftar syarat: hitung yang dicentang, lalu susun pesan WhatsApp
const syarat = $('.syarat');
const kotak = $$('input', syarat);
const hitung = () => {
  const n = kotak.filter((k) => k.checked).length;
  $('.hitung').textContent = n === 0 ? 'Belum ada yang dicentang' : n === kotak.length ? 'Semua sudah siap' : `${n} dari ${kotak.length} sudah siap`;
};
syarat.addEventListener('change', hitung);
hitung();
syarat.addEventListener('submit', (e) => {
  e.preventDefault();
  const daftar = (ada) => kotak.filter((k) => k.checked === ada).map((k) => `- ${k.value}`).join('\n');
  const bagian = ['Halo, saya ingin mendaftar sebagai calon pekerja migran.'];
  if (daftar(true)) bagian.push(`Sudah ada:\n${daftar(true)}`);
  if (daftar(false)) bagian.push(`Belum ada:\n${daftar(false)}`);
  window.open(`${syarat.action}?text=${encodeURIComponent(bagian.join('\n\n'))}`, '_blank', 'noopener');
});

// Status jam layanan menurut waktu Jakarta.
// Hari libur nasional menurut SKB 3 Menteri. Tambahkan daftar tahun berikutnya setelah SKB terbit;
// untuk tahun yang belum ada daftarnya, status tidak ditampilkan. Cuti bersama dihitung sebagai hari kerja biasa.
const hariLibur = {
  2026: ['12-25'],
  2027: ['01-01', '01-05', '02-06', '03-08', '03-10', '03-11', '03-26', '03-28', '05-01', '05-06', '05-17', '05-20', '06-01', '06-06', '08-15', '08-17', '12-25', '12-26'],
};
const bagianWaktu = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map((b) => [b.type, b.value]));
const tutupJam = { Sun: 0, Sat: 12 }[bagianWaktu.weekday] ?? 17;
const liburTahunIni = hariLibur[bagianWaktu.year];
const sedangLibur = Boolean(liburTahunIni?.includes(`${bagianWaktu.month}-${bagianWaktu.day}`));
const sedangBuka = !sedangLibur && Number(bagianWaktu.hour) >= 9 && Number(bagianWaktu.hour) < tutupJam;
if (liburTahunIni) {
  $('.status').textContent = sedangLibur ? 'Hari ini libur nasional, kantor tutup' : sedangBuka ? 'Sekarang jam layanan' : 'Sekarang di luar jam layanan';
  $('.status').classList.toggle('buka', sedangBuka);
} else $('.status').remove();

// Asisten KTM: menjawab pertanyaan umum dari daftar jawaban di bawah ini, tanpa mengirim data ke mana pun.
// Kata kunci cukup awal katanya, misalnya "daftar" juga cocok dengan "mendaftar" dan "pendaftaran".
const jawaban = [
  { kunci: ['syarat', 'persyaratan', 'daftar', 'umur', 'usia', 'ijazah', 'lulusan'], bobot: 3, teks: 'Syarat umum: usia 18 sampai 40 tahun, sehat jasmani dan rohani (medical check up), serta menyiapkan KTP, KK, akta kelahiran, ijazah terakhir, SKCK, dan surat izin suami, istri, atau orang tua. Syarat tiap negara bisa berbeda, jadi pastikan ke admin.' },
  { kunci: ['biaya', 'bayar', 'ongkos', 'potongan', 'modal', 'gratis', 'uang'], bobot: 4, teks: 'Biaya bergantung pada negara dan jenis pekerjaan, jadi saya tidak bisa menyebut angkanya di sini. Minta rinciannya secara tertulis ke admin sebelum membayar apa pun.' },
  { kunci: ['gaji', 'upah', 'penghasilan', 'lembur'], bobot: 4, teks: 'Gaji mengikuti aturan negara tujuan dan kontrak kerja, dan bisa berubah. Tanyakan angka terbaru ke admin, dan baca kontraknya sebelum tanda tangan.' },
  { kunci: ['berapa lama', 'lama proses', 'kapan berangkat', 'tahap', 'alur', 'proses', 'langkah', 'cara'], bobot: 2, teks: 'Tahapnya: konseling dan pendaftaran, pemeriksaan kesehatan, pelatihan bahasa dan keterampilan, pengurusan paspor, visa kerja, dan E-PMI, orientasi, lalu berangkat. Lamanya berbeda untuk tiap negara, jadi tanyakan perkiraannya ke admin.' },
  { kunci: ['dokumen', 'paspor', 'visa', 'surat', 'skck', 'berkas'], bobot: 3, teks: 'Kami membantu pengurusan paspor, visa kerja, pendaftaran E-PMI di SISKOPMI, dan BPJS Ketenagakerjaan. Yang perlu Anda siapkan: KTP, KK, akta kelahiran, ijazah, SKCK, dan surat izin keluarga.' },
  { kunci: ['latih', 'pelatihan', 'blk', 'belajar', 'kursus', 'bahasa', 'mandarin', 'kantonis', 'inggris', 'praktik'], bobot: 3, teks: 'Calon pekerja belajar bahasa Mandarin, Kantonis, atau Inggris, keterampilan kerja, dan budaya negara tujuan di pusat pelatihan kami. Ada ruang praktik dapur, kamar tidur, dan perawatan.' },
  { kunci: ['asrama', 'menginap', 'tinggal', 'makan', 'mess'], bobot: 3, teks: 'Ya, kami menyediakan asrama dan makan harian selama pelatihan. Tanyakan ketersediaan tempat ke admin.' },
  { kunci: ['tipu', 'penipuan', 'palsu', 'calo', 'aman'], bobot: 5, teks: 'Hati-hati terhadap pihak yang mengatasnamakan kami. Kontak resmi kami: WhatsApp +62 813 7700 5211 dan email info@ptktm.id. Jangan membayar kepada perorangan. Kalau ragu, datang langsung ke kantor di Subang.' },
  { kunci: ['legal', 'izin', 'ijin', 'resmi', 'nib', 'sip3mi', 'terdaftar', 'kemnaker', 'lisensi'], bobot: 3, teks: 'PT Karya Tenaga Mandiri memiliki NIB 1209230133405. Untuk nomor dan bukti izin penempatan (SIP3MI), minta langsung ke admin dan cocokkan dengan data pemerintah.' },
  { kunci: ['jam', 'buka', 'tutup', 'operasional', 'libur', 'sabtu', 'minggu'], bobot: 3, teks: 'Kantor buka Senin sampai Jumat pukul 09.00 sampai 17.00 WIB, dan Sabtu pukul 09.00 sampai 12.00 WIB. Minggu dan hari libur nasional tutup.' },
  { kunci: ['alamat', 'lokasi', 'kantor', 'dimana', 'di mana', 'subang', 'datang', 'peta'], bobot: 2, teks: 'Kantor kami di Dusun Betok RT 005 RW 002, Mulyasari, Kecamatan Binong, Subang, Jawa Barat 41253.' },
  { kunci: ['wa', 'whatsapp', 'kontak', 'admin', 'nomor', 'telepon', 'telpon', 'hubungi', 'email', 'instagram', 'tiktok'], bobot: 2, teks: 'WhatsApp dan telepon: +62 813 7700 5211. Email: info@ptktm.id. Instagram: @karyatenagamandiri. TikTok: @ptktm.id.' },
  { kunci: ['asuransi', 'bpjs', 'lindung', 'perlindungan'], bobot: 3, teks: 'Pekerja didaftarkan ke BPJS Ketenagakerjaan sebelum berangkat, dan perlindungannya berlaku sebelum, selama, dan setelah bekerja.' },
  { kunci: ['masalah', 'keluhan', 'kabur', 'majikan', 'lapor', 'sakit', 'pulang'], bobot: 4, teks: 'Kalau Anda sedang bekerja di luar negeri dan ada masalah, segera hubungi admin kami di +62 813 7700 5211. Dalam keadaan darurat, hubungi juga KBRI, KJRI, atau KDEI setempat.' },
  { kunci: ['kerja sama', 'kerjasama', 'mitra', 'agensi', 'agency'], bobot: 4, teks: 'Kami terbuka untuk kerja sama dengan agensi dan mitra penempatan. Kirim perkenalan ke info@ptktm.id atau hubungi admin lewat WhatsApp.' },
  { kunci: ['taiwan'], bobot: 2, teks: 'Taiwan adalah negara penempatan utama kami. Calon pekerja belajar bahasa Mandarin sebelum berangkat.' },
  { kunci: ['hong kong', 'hongkong', 'hk'], bobot: 2, teks: 'Untuk Hong Kong, calon pekerja belajar bahasa Kantonis, dan kontrak kerjanya mengikuti aturan setempat.' },
  { kunci: ['singapura', 'singapore'], bobot: 2, teks: 'Penempatan ke Singapura dilengkapi asuransi perlindungan dan pembekalan bahasa.' },
  { kunci: ['malaysia'], bobot: 2, teks: 'Penempatan ke Malaysia menggunakan izin kerja resmi, dengan pendampingan dari kami.' },
  { kunci: ['negara', 'tujuan', 'luar negeri', 'lowongan', 'job', 'kerja', 'pekerjaan'], bobot: 1, teks: 'Negara tujuan kami: Taiwan, Hong Kong, Singapura, dan Malaysia. Lowongan yang sedang dibuka berubah-ubah, jadi tanyakan ke admin.' },
  { kunci: ['terima kasih', 'makasih', 'thanks'], bobot: 1, teks: 'Sama-sama. Semoga lancar, dan silakan bertanya lagi kapan saja.' },
  { kunci: ['halo', 'hai', 'hallo', 'selamat', 'assalamualaikum', 'permisi'], bobot: 0.5, teks: 'Halo. Silakan tanyakan syarat, pelatihan, dokumen, atau negara tujuan.' },
];
function cariJawaban(tanya) {
  const teks = ` ${tanya.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  const kata = teks.trim().split(' ');
  const cocok = (k) => {
    if (k.includes(' ')) return teks.includes(` ${k}`);
    if (k.length <= 3) return kata.includes(k);
    return kata.some((w) => w.replace(/^(men|mem|meng|me|pen|pem|peng|pe|di|ber|ter)(?=\p{L}{4})/u, '').startsWith(k) || w.startsWith(k));
  };
  let hasil = null;
  let nilai = 0;
  jawaban.forEach((j) => {
    const jumlah = j.kunci.filter(cocok).length;
    if (jumlah && j.bobot + jumlah > nilai) { hasil = j; nilai = j.bobot + jumlah; }
  });
  return hasil?.teks;
}
const chat = $('#asisten');
const chatBuka = $('.tanya');
const chatLog = $('.log', chat);
const chatForm = $('form', chat);
const chatInput = $('input', chatForm);
chatBuka.hidden = false;
function pesan(siapa, teks) {
  const p = document.createElement('p');
  p.className = siapa;
  p.textContent = teks;
  chatLog.append(p);
  chatLog.scrollTop = chatLog.scrollHeight;
  return p;
}
function tanyakan(tanya) {
  pesan('saya', tanya);
  const balasan = pesan('ktm', 'Mengetik…');
  setTimeout(() => {
    const teks = cariJawaban(tanya);
    balasan.textContent = teks || 'Saya belum punya jawaban untuk pertanyaan itu. Admin kami bisa membantu Anda.';
    const a = document.createElement('a');
    a.href = `https://wa.me/6281377005211?text=${encodeURIComponent(`Halo, saya ingin bertanya: ${tanya}`)}`;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = teks ? 'Tanya lebih lanjut ke admin' : 'Kirim pertanyaan ini ke admin';
    balasan.append(a);
    chatLog.scrollTop = chatLog.scrollHeight;
  }, calm.matches ? 0 : 450);
}
function setChat(buka) {
  chat.hidden = !buka;
  chatBuka.hidden = buka;
  chatBuka.setAttribute('aria-expanded', buka);
  if (buka) {
    if (!chatLog.children.length) pesan('ktm', 'Halo, saya asisten PT Karya Tenaga Mandiri. Apa yang ingin Anda ketahui?');
    if (matchMedia('(hover: hover)').matches) chatInput.focus(); else $('[data-tutup]', chat).focus();
  } else chatBuka.focus();
}
chatBuka.addEventListener('click', () => setChat(true));
$('[data-tutup]', chat).addEventListener('click', () => setChat(false));
chat.addEventListener('keydown', (e) => { if (e.key === 'Escape') setChat(false); });
$$('.contoh button', chat).forEach((b) => b.addEventListener('click', () => tanyakan(b.textContent)));
chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const tanya = chatInput.value.trim();
  if (!tanya) return;
  chatInput.value = '';
  tanyakan(tanya);
});

// Kembang api tahun baru. Ketuk langit untuk menyalakan sendiri.
if (document.documentElement.classList.contains('tahunbaru')) {
  const hero = $('.hero');
  const canvas = $('.kembangapi');
  const stop = $('.henti');
  const ctx = canvas.getContext('2d');
  const colors = ['#ffb340', '#ffe2a3', '#ffffff', '#7fb8ff', '#ff6b57'];
  const any = (a, b) => a + Math.random() * (b - a);
  let W = 0;
  let H = 0;
  let sky = 0;
  let rockets = [];
  let sparks = [];
  let glows = [];
  let wait = 500;
  let last = 0;
  let frameId = 0;
  let on = !calm.matches;
  let visible = true;
  function size() {
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    W = hero.clientWidth;
    H = hero.clientHeight;
    sky = Math.min(H * 0.5, 460);
    canvas.width = W * scale;
    canvas.height = H * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  function burst(x, y) {
    if (sparks.length > 900) return;
    const color = colors[Math.floor(Math.random() * colors.length)];
    const count = W < 700 ? 70 : 120;
    glows.push({ x, y, color, life: 0 }); // cahaya letusan menerangi langit dan gedung
    const power = any(0.75, 1.15) * Math.min(W, 1100) / 1100 + 0.35;
    const ring = Math.random() < 0.3;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + any(-0.05, 0.05);
      const v = (ring ? 190 : 215 * Math.sqrt(Math.random())) * power;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: any(1.3, 2.2), color: i % 6 ? color : '#ffffff' });
    }
  }
  function launch(x, y) {
    if (x === undefined) {
      const button = $('.btn', hero).getBoundingClientRect().bottom - hero.getBoundingClientRect().top;
      if (W >= 700) { x = any(W * 0.52, W * 0.94); y = any(sky * 0.22, sky * 0.8); }
      else if (Math.random() < 0.7) { x = any(W * 0.15, W * 0.85); y = any(button + 95, button + 170); } // langit di atas gedung
      else { x = any(W * 0.72, W * 0.92); y = any(150, 200); } // di samping angka 2027
    }
    rockets.push({ x: x + any(-40, 40), y: Math.min(H, y + 380), tx: x, ty: y });
  }
  function step(now) {
    const dt = Math.min((now - last) / 1000, 0.04);
    last = now;
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    glows = glows.filter((g) => {
      g.life += dt;
      const left = 1 - g.life / 0.9;
      if (left <= 0) return false;
      const radius = Math.min(W, 900) * 0.5;
      const light = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, radius);
      light.addColorStop(0, g.color);
      light.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.24 * left * Math.min(1, g.life * 12);
      ctx.fillStyle = light;
      ctx.fillRect(g.x - radius, g.y - radius, radius * 2, radius * 2);
      return true;
    });
    wait -= dt * 1000;
    if (wait < 0) {
      launch();
      if (Math.random() < 0.45) launch();
      wait = any(550, 1200);
    }
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffe2a3';
    rockets = rockets.filter((r) => {
      const k = 1 - Math.exp(-dt * 3.4);
      r.x += (r.tx - r.x) * k;
      r.y += (r.ty - r.y) * k;
      ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - (r.tx - r.x) * 0.12, r.y + 6 + (r.y - r.ty) * 0.16); ctx.stroke();
      if (r.y - r.ty > 9) return true;
      burst(r.x, r.y);
      return false;
    });
    const drag = Math.exp(-dt * 1.7);
    sparks = sparks.filter((s) => {
      s.life += dt;
      s.vx *= drag;
      s.vy = s.vy * drag + 62 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const left = 1 - s.life / s.max;
      if (left <= 0) return false;
      ctx.globalAlpha = Math.min(1, left * 1.6);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 0.9 + left * 1.8;
      ctx.beginPath(); ctx.moveTo(s.x - s.vx * 0.13, s.y - s.vy * 0.13); ctx.lineTo(s.x, s.y); ctx.stroke();
      return true;
    });
    frameId = requestAnimationFrame(step);
  }
  function sync() {
    const run = on && visible && !document.hidden;
    stop.textContent = on ? 'Hentikan kembang api' : 'Nyalakan kembang api';
    if (run && !frameId) { last = performance.now(); frameId = requestAnimationFrame(step); }
    if (!run && frameId) { cancelAnimationFrame(frameId); frameId = 0; }
    if (!on) { ctx.clearRect(0, 0, W, H); rockets = []; sparks = []; glows = []; }
  }
  size();
  addEventListener('resize', () => { if (hero.clientWidth !== W || hero.clientHeight !== H) size(); });
  stop.addEventListener('click', () => { on = !on; sync(); });
  hero.addEventListener('click', (e) => {
    if (!on || e.target.closest('a, button')) return;
    const r = hero.getBoundingClientRect();
    launch(e.clientX - r.left, e.clientY - r.top);
  });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(hero);
  sync();
}
