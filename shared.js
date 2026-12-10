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
  if (page === 'admin') {
  document.querySelector('#site-header').innerHTML = `<div class="header-inner"><a class="brand" href="index.html" aria-label="Bolle med ost – Forside"><img src="Billeder/BMOLogo_banner.svg" alt="Bolle med ost"></a><nav class="main-nav" aria-label="Hovednavigation">${[['index','Forside'],['stats','Statistik'],['map','Kort'],['community','Community'],['about','Om os'],['admin','Administration']].map(([key,label]) => `<a href="${key}.html" ${key === page ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav><span class="header-note">Til os, der elsker en god BMO.</span></div>`;
  } else {
    const header = document.querySelector('#site-header');
    header.classList.add('navbar');
    document.body.classList.add('has-navbar');
    header.innerHTML = `<a class="logo" href="index.html" aria-label="Bolle med ost – Forside"><img src="Billeder/BMOLogo_banner.svg" alt="Bolle med ost"></a><nav aria-label="Hovednavigation"><ul class="nav-list">${[['index','Forside'],['stats','Statistik'],['map','Kort'],['community','Community'],['about','Om os'],['admin','Administration']].map(([key,label]) => `<li><a href="${key}.html" ${key === page ? 'aria-current="page"' : ''}>${label}</a></li>`).join('')}</ul></nav>`;
  }
  return { escape, notice, run, date };
})();
