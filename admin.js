'use strict';
(() => {
  const { escape: e, notice, run, date } = BMOUI;
  const $ = selector => document.querySelector(selector);
  let activeSection = 'moderation';
  function render() {
    const authenticated = BMO.isAdmin();
    $('#login-panel').hidden = authenticated;
    $('#admin-dashboard').hidden = !authenticated;
    if (!authenticated) return;
    const state = BMO.read();
    const entries = [...state.posts.map(item => ({...item,kind:'posts'})),...state.comments.map(item => ({...item,kind:'comments'}))].sort((a,b) => new Date(b.created)-new Date(a.created));
    const needsAttention = item => item.status === 'pending' || item.reports.length > 0;
    $('#admin-stats').innerHTML = `<span><strong>${entries.filter(needsAttention).length}</strong> kræver handling</span><span><strong>${state.members.length}</strong> medlemmer</span><span><strong>${state.posts.filter(post => post.status === 'visible').length}</strong> offentlige opslag</span><span><strong>${state.comments.filter(comment => comment.status === 'visible' && state.posts.some(post => post.id === comment.postId && post.status === 'visible')).length}</strong> offentlige kommentarer</span>`;
    const filter = $('#moderation-filter').value;
    const shown = entries.filter(item => filter === 'all' || (filter === 'attention' ? needsAttention(item) : item.status === filter));
    $('#moderation-list').innerHTML = shown.length ? shown.map(item => {
      const member = state.members.find(entry => entry.id === item.memberId);
      const parent = item.kind === 'comments' ? state.posts.find(post => post.id === item.postId) : null;
      return `<article class="panel moderation-card"><div class="post-top"><span class="tag">${item.kind === 'posts' ? 'Opslag' : 'Kommentar'}</span><span class="badge ${item.status}">${{visible:'Offentligt',pending:'Afventer godkendelse',hidden:'Skjult'}[item.status]}</span>${item.reports.length ? `<span class="badge pending">${item.reports.length} anmeldelse(r)</span>` : ''}</div><h3>${e(item.title || `Svar til: ${parent?.title || 'Slettet opslag'}`)}</h3><p class="user-content">${e(item.body)}</p><p class="muted">${e(member?.name || 'Tidligere medlem')} · ${e(date(item.created))}</p>${item.reason ? `<p class="moderation-reason">${e(item.reason)}</p>` : ''}${parent && parent.status !== 'visible' ? '<p class="form-hint">Det tilhørende opslag er ikke offentligt. Kommentaren vises først, når opslaget er godkendt.</p>' : ''}<div class="action-row">${item.status !== 'visible' || item.reports.length ? `<button data-action="visible" data-kind="${item.kind}" data-id="${e(item.id)}" class="small-button">${item.status === 'visible' ? 'Behold og afvis anmeldelser' : 'Godkend og vis'}</button>` : ''}${item.status !== 'hidden' ? `<button data-action="hidden" data-kind="${item.kind}" data-id="${e(item.id)}" class="button secondary small-button">Skjul</button>` : ''}<button data-action="delete" data-kind="${item.kind}" data-id="${e(item.id)}" class="quiet danger">Slet permanent</button></div></article>`;
    }).join('') : '<div class="empty-state"><span class="small-icon" aria-hidden="true">✓</span><h3>Alt er på plads.</h3><p>Der er intet indhold i denne visning.</p></div>';
    $('#members-list').innerHTML = state.members.map(member => `<form class="panel member-card" data-member="${e(member.id)}"><div class="byline"><span class="avatar" aria-hidden="true">${e(member.name.slice(0,1))}</span><h3>${e(member.name)}</h3>${member.blocked ? '<span class="badge hidden">Blokeret</span>' : ''}</div><label for="title-${e(member.id)}">Titel</label><input id="title-${e(member.id)}" name="title" value="${e(member.title)}" minlength="2" maxlength="30" required><label for="role-${e(member.id)}">Rolle</label><select id="role-${e(member.id)}" name="role"><option value="member" ${member.role === 'member' ? 'selected' : ''}>Medlem</option><option value="moderator" ${member.role === 'moderator' ? 'selected' : ''}>Moderator (demo)</option></select><label class="checkbox-label"><input type="checkbox" name="blocked" ${member.blocked ? 'checked' : ''}> Blokér fra at skrive og vurdere</label><button type="submit" class="small-button">Gem medlem</button></form>`).join('');
    $('#filter-enabled').checked = state.settings.filterEnabled;
    $('#filter-words').value = state.settings.words.join('\n');
    setSection(activeSection);
  }
  function setSection(section) {
    activeSection = section;
    document.querySelectorAll('[data-section]').forEach(button => { if (button.dataset.section === section) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current'); });
    ['moderation','members','settings'].forEach(name => { $(`#${name}-section`).hidden = name !== section; });
  }
  $('#login-form').addEventListener('submit', event => {
    event.preventDefault(); $('#login-error').textContent = '';
    try { const data = new FormData(event.target); BMO.login(data.get('username'),data.get('password')); event.target.reset(); render(); notice('Du er logget ind som demo-admin.'); }
    catch(error) { $('#login-error').textContent = error.message; }
  });
  $('#logout').addEventListener('click', () => run(() => { BMO.logout(); render(); $('#username').focus(); notice('Du er logget ud.'); }));
  document.querySelector('.admin-tabs').addEventListener('click', event => { const button = event.target.closest('[data-section]'); if (button) run(() => { setSection(button.dataset.section); render(); }); });
  $('#moderation-filter').addEventListener('change', () => run(render));
  $('#moderation-list').addEventListener('click', event => {
    const button = event.target.closest('[data-action]'); if (!button) return;
    if (button.dataset.action === 'delete' && !confirm('Slet indholdet permanent? Sletter du et opslag, slettes alle tilhørende kommentarer også.')) return;
    run(() => { BMO.moderate(button.dataset.kind,button.dataset.id,button.dataset.action); render(); notice('Moderationen er gemt. Community er opdateret.'); });
  });
  $('#members-list').addEventListener('submit', event => {
    const form = event.target.closest('[data-member]'); if (!form) return; event.preventDefault();
    run(() => { const data = new FormData(form); BMO.updateMember(form.dataset.member,data.get('title'),data.get('role'),data.has('blocked')); render(); notice('Medlemmet er opdateret.'); });
  });
  $('#filter-form').addEventListener('submit', event => { event.preventDefault(); run(() => { BMO.updateFilter($('#filter-enabled').checked,$('#filter-words').value); render(); notice('Det automatiske filter er gemt.'); }); });
  // Avoid overwriting unsaved administration forms when another tab changes data.
  window.addEventListener('storage', event => { if ([BMO.KEY,null].includes(event.key) && BMO.isAdmin()) { if (activeSection === 'moderation') run(render); else notice('Community er ændret i en anden fane. Skift område for at hente opdateringer.'); } });
  run(render);
})();
