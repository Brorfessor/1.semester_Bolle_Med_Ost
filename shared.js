'use strict';
const BMOUI = (() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let noticeTimer;
  function notice(message) {
    const element = document.querySelector('#notice');
    if (!element) return;
    element.textContent = message;
    element.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { element.hidden = true; }, 6500);
  }
  function run(action) {
    try { return action(); } catch (error) { notice(error.message); return undefined; }
  }
  const date = value => new Intl.DateTimeFormat('da-DK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
  const page = document.body.dataset.page;
  document.querySelector('#site-header').innerHTML = `<div class="header-inner"><a class="brand" href="community.html" aria-label="Bolle med ost – Community"><img src="Billeder/BMO_logo.png" alt="Bolle med ost"></a><nav class="main-nav" aria-label="Hovednavigation">${[['community','Community'],['about','Om os'],['admin','Administration']].map(([key,label]) => `<a href="${key}.html" ${key === page ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav><span class="header-note">Til os, der elsker en god BMO.</span></div>`;
  document.querySelector('#site-footer').innerHTML = '<div class="footer-inner"><a class="footer-brand" href="community.html">bolle med ost<span>Et lille måltid. Et stort fællesskab.</span></a><a href="https://www.instagram.com/bolle.med.ost/" target="_blank" rel="noopener noreferrer">Følg med på Instagram ↗</a><span>Studieprototype · Lokale demodata</span></div>';
  return { escape, notice, run, date };
})();
