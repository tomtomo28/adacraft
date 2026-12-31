// Video baru dimuat dari TikTok setelah diklik. Tanpa JavaScript, tautan membuka TikTok.
const dialog = document.getElementById('player');
const frame = dialog.querySelector('.frame');

document.querySelectorAll('[data-video]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || !dialog.showModal) return;
    event.preventDefault();
    const title = link.querySelector('.vtitle').textContent;
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.tiktok.com/player/v1/${link.dataset.video}?autoplay=1&rel=0`;
    iframe.title = title;
    iframe.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    iframe.allowFullscreen = true;
    frame.replaceChildren(iframe);
    document.getElementById('ptitle').textContent = title;
    document.getElementById('plink').href = link.href;
    dialog.showModal();
  });
});

document.getElementById('pclose').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => frame.replaceChildren()); // hentikan video
