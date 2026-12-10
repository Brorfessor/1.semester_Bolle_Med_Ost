'use strict';
(() => {
  const { escape: e, notice, run, date } = BMOUI;
  const $ = selector => document.querySelector(selector);
  let state;
  const author = memberId => state.members.find(member => member.id === memberId);
  function byline(item) {
    const member = author(item.memberId);
    return `<span class="avatar" aria-hidden="true">${e(member?.name.slice(0, 1) || '?')}</span><span><strong>${e(member?.name || 'Tidligere medlem')}</strong> <span class="member-title">${e(member?.title || '')}${member?.role === 'moderator' ? ' · Moderator' : ''}</span><span class="timestamp">${e(date(item.created))}</span></span>`;
  }
  function reportButton(kind, item) {
    const member = BMO.current(state);
    if (!member || member.blocked || member.id === item.memberId || item.status !== 'visible') return '';
    const reported = item.reports.includes(member.id);
    return `<button class="quiet" data-report="${kind}" data-id="${e(item.id)}" ${reported ? 'disabled' : ''}>${reported ? 'Anmeldt' : 'Anmeld'}</button>`;
  }
  function renderPosts() {
    const member = BMO.current(state);
    const search = $('#post-search').value.toLocaleLowerCase('da-DK').trim();
    const category = $('#category-filter').value;
    const readable = item => item.status === 'visible' || (item.status === 'pending' && item.memberId === member?.id);
    const count = post => state.comments.filter(comment => comment.postId === post.id && comment.status === 'visible').length;
    const posts = state.posts.filter(post => readable(post) && (!category || post.category === category) && `${post.title} ${post.body}`.toLocaleLowerCase('da-DK').includes(search));
    posts.sort($('#post-sort').value === 'comments' ? (a,b) => count(b) - count(a) || new Date(b.created) - new Date(a.created) : (a,b) => new Date(b.created) - new Date(a.created));
    const open = new Set([...document.querySelectorAll('details[open]')].map(element => element.dataset.post));
    const drafts = new Map([...document.querySelectorAll('[data-comment]')].map(form => [form.dataset.comment, form.elements.body.value]));
    $('#post-list').innerHTML = posts.length ? posts.map(post => `<article class="post-card"><div class="post-top"><span class="tag">${e(post.category)}</span>${post.status === 'pending' ? '<span class="badge pending">Afventer godkendelse · Kun synlig for dig</span>' : ''}</div><h3>${e(post.title)}</h3><p class="user-content">${e(post.body)}</p><div class="byline">${byline(post)}</div><div class="post-bottom"><details data-post="${e(post.id)}" ${open.has(post.id) ? 'open' : ''}><summary>${count(post)} kommentarer <span aria-hidden="true">↗</span></summary><div class="comments">${state.comments.filter(comment => comment.postId === post.id && readable(comment)).map(comment => `<article class="comment"><div class="byline">${byline(comment)}</div><p class="user-content">${e(comment.body)}</p>${comment.status === 'pending' ? '<span class="badge pending">Afventer godkendelse · Kun synlig for dig</span>' : ''}${reportButton('comments',comment)}</article>`).join('') || '<p class="muted">Vær den første til at svare.</p>'}${post.status === 'visible' ? `<form data-comment="${e(post.id)}"><label for="reply-${e(post.id)}">Dit svar</label><textarea id="reply-${e(post.id)}" name="body" required minlength="2" maxlength="1000" rows="2" placeholder="Giv dit besyv med …"></textarea><button type="submit" class="small-button">Send kommentar</button></form>` : '<p class="form-hint">Du kan få svar, når opslaget er godkendt.</p>'}</div></details>${reportButton('posts',post)}</div></article>`).join('') : '<div class="empty-state"><h3>Her er lidt stille.</h3><p>Prøv en anden søgning, eller start selv en samtale.</p></div>';
    document.querySelectorAll('[data-comment]').forEach(form => { form.elements.body.value = drafts.get(form.dataset.comment) || ''; });
  }
  function renderRatings() {
    const member = BMO.current(state);
    $('#rating-list').innerHTML = state.places.map((place, index) => {
      const ratings = state.ratings.filter(rating => rating.placeId === place.id);
      const average = ratings.length ? (ratings.reduce((sum,rating) => sum + rating.value,0) / ratings.length).toLocaleString('da-DK',{maximumFractionDigits:1,minimumFractionDigits:1}) : '–';
      const own = ratings.find(rating => rating.memberId === member?.id)?.value;
      return `<article class="rating-card"><div class="place-art art-${index}" aria-hidden="true"><span>bolle<br>med ost.</span><span class="place-number">0${index+1}</span></div><div class="rating-content"><p class="eyebrow">${e(place.city)}</p><h3>${e(place.name)}</h3><p>${e(place.note)}</p><p class="rating-average"><span aria-hidden="true">★</span> <strong>${average}</strong> <span class="muted">/ 5 · ${ratings.length} vurderinger</span></p><div class="star-buttons" role="group" aria-label="Vurdér ${e(place.name)}">${[1,2,3,4,5].map(value => `<button class="star ${value <= (own || 0) ? 'selected' : ''}" data-rate="${e(place.id)}" data-value="${value}" aria-label="${value} ${value === 1 ? 'stjerne' : 'stjerner'}" aria-pressed="${value === own}">★</button>`).join('')}</div><p class="form-hint">${own ? `Din vurdering: ${own} / 5 · Klik for at ændre` : 'Klik på en stjerne for at vurdere'}</p></div></article>`;
    }).join('');
  }
  function render() {
    state = BMO.read();
    const member = BMO.current(state);
    $('#community-stats').innerHTML = `<span><strong>${state.members.length}</strong> ostevenner</span><span><strong>${state.posts.filter(post => post.status === 'visible').length}</strong> samtaler</span><span><strong>${state.ratings.length}</strong> smagsoplevelser vurderet</span><span class="stats-note">Mange meninger. Samme kærlighed til BMO.</span>`;
    $('#join-form').hidden = Boolean(member);
    $('#member-status').innerHTML = member ? `<p>Du er med som <strong>${e(member.name)}</strong>.</p><span class="tag">${e(member.title)}</span>${member.role === 'moderator' ? '<p class="form-hint">Moderator</p>' : ''}${member.blocked ? '<p class="error">Du er blokeret fra at skrive og vurdere.</p>' : '<p class="form-hint">Din profil gemmes i denne browser.</p>'}` : '<p>Vælg et navn, og del dine bedste fund. Ingen konto nødvendig i demoen.</p>';
    renderPosts(); renderRatings();
  }
  $('#join-form').addEventListener('submit', event => { event.preventDefault(); run(() => { BMO.join(new FormData(event.target).get('name')); render(); notice('Velkommen til bordet! Du kan nu skrive og vurdere.'); }); });
  $('#post-form').addEventListener('submit', event => {
    event.preventDefault(); run(() => {
      const data = new FormData(event.target); const post = BMO.addPost(data.get('title'),data.get('body'),data.get('category'));
      event.target.reset(); render(); notice(post.status === 'pending' ? 'Dit opslag afventer godkendelse hos administrationen.' : 'Dit opslag er delt med fællesskabet.');
    });
  });
  $('#post-list').addEventListener('submit', event => {
    const form = event.target.closest('[data-comment]'); if (!form) return;
    event.preventDefault(); run(() => { const comment = BMO.addComment(form.dataset.comment,new FormData(form).get('body')); form.reset(); render(); notice(comment.status === 'pending' ? 'Din kommentar afventer godkendelse.' : 'Din kommentar er sendt.'); });
  });
  $('#post-list').addEventListener('click', event => {
    const button = event.target.closest('[data-report]'); if (!button) return;
    run(() => { BMO.report(button.dataset.report,button.dataset.id); render(); notice('Tak. En administrator kan nu gennemgå indholdet.'); });
  });
  $('#rating-list').addEventListener('click', event => {
    const button = event.target.closest('[data-rate]'); if (!button) return;
    run(() => { BMO.rate(button.dataset.rate,Number(button.dataset.value)); render(); const updated = [...document.querySelectorAll('[data-rate]')].find(item => item.dataset.rate === button.dataset.rate && item.dataset.value === button.dataset.value); updated?.focus(); notice('Din vurdering er gemt. Tak for dit bidrag!'); });
  });
  $('#post-search').addEventListener('input', () => run(renderPosts));
  ['#category-filter','#post-sort'].forEach(selector => $(selector).addEventListener('change', () => run(renderPosts)));
  window.addEventListener('storage', event => { if ([BMO.KEY,BMO.MEMBER,null].includes(event.key)) run(render); });
  run(render);
})();
