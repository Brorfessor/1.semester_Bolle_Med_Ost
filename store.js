'use strict';
// Local prototype only. A production version must enforce identity and permissions on a server.
const BMO = (() => {
  const KEY = 'bmo.community.v1';
  const MEMBER = 'bmo.member.v1';
  const ADMIN = 'bmo.admin.v1';
  const categories = ['Anbefalinger', 'Spørgsmål', 'Bolle-snak'];
  const id = () => crypto.randomUUID();
  function seed() {
    const ago = hours => new Date(Date.now() - hours * 3600000).toISOString();
    return {
      version: 1,
      members: [
        { id: 'm1', name: 'Sofie', title: 'Bolleentusiast', role: 'member', blocked: false },
        { id: 'm2', name: 'Mikkel', title: 'Ostekender', role: 'member', blocked: false },
        { id: 'm3', name: 'Freja', title: 'BMO-ven', role: 'moderator', blocked: false }
      ],
      posts: [
        { id: 'p1', memberId: 'm1', title: 'Hvad gør en bolle med ost helt perfekt?', body: 'For mig er det en sprød skorpe, koldt smør og en ost med lidt karakter. Hvad går I efter, når I vælger en BMO?', category: 'Bolle-snak', created: ago(2), status: 'visible', reports: [], reason: '' },
        { id: 'p2', memberId: 'm2', title: 'Jeres bedste tip til en BMO i København?', body: 'Jeg skal på en lille bolletur i weekenden. Hvor ville I starte? Gerne et sted med god kaffe og plads til at sidde lidt.', category: 'Spørgsmål', created: ago(8), status: 'visible', reports: [], reason: '' },
        { id: 'p3', memberId: 'm3', title: 'En varm anbefaling: prøv en lagret ost', body: 'En skive lagret ost på en friskbagt surdejsbolle kan virkelig noget. Prøv det næste gang, hvis du plejer at vælge den milde!', category: 'Anbefalinger', created: ago(22), status: 'visible', reports: [], reason: '' },
        { id: 'p4', memberId: 'm2', title: 'Eksempel til moderation', body: 'Dette er et demoopslag med ordet spam. Det afventer en administrators godkendelse.', category: 'Bolle-snak', created: ago(1), status: 'pending', reports: [], reason: 'Automatisk filter: spam' }
      ],
      comments: [
        { id: 'c1', postId: 'p1', memberId: 'm2', body: 'Helt enig i koldt smør! Og gerne en bolle, der stadig er lidt lun.', created: ago(1.5), status: 'visible', reports: [], reason: '' },
        { id: 'c2', postId: 'p2', memberId: 'm1', body: 'Jeg ville starte med et lille bageri og spørge, hvilken ost de bruger. Det giver tit en god snak.', created: ago(6), status: 'visible', reports: [], reason: '' }
      ],
      places: [
        { id: 's1', name: 'Bageriet på hjørnet', city: 'København · Demosted', note: 'Sprød surdej & god plads til smør.' },
        { id: 's2', name: 'Den lille kaffebar', city: 'Aarhus · Demosted', note: 'En rolig kaffepause med ost på.' },
        { id: 's3', name: 'Morgenbordet', city: 'Odense · Demosted', note: 'Lune boller og en god start på dagen.' }
      ],
      ratings: [{ placeId: 's1', memberId: 'm1', value: 5 }, { placeId: 's1', memberId: 'm2', value: 4 }, { placeId: 's2', memberId: 'm3', value: 4 }],
      settings: { filterEnabled: true, words: ['spam', 'idiot', 'svindel'] }
    };
  }
  function read() {
    let raw;
    try { raw = localStorage.getItem(KEY); }
    catch { throw new Error('Browseren tillader ikke lokal lagring. Aktivér lagring for at bruge demoen.'); }
    if (!raw) return seed();
    try {
      const state = JSON.parse(raw);
      if (state.version !== 1 || !['members','posts','comments','places','ratings'].every(key => Array.isArray(state[key])) || !state.settings || !Array.isArray(state.settings.words)) throw new Error();
      return state;
    } catch { throw new Error('De gemte demodata kunne ikke læses. Sikkerhedskopiér eller fjern browserens bmo.community.v1-data for at starte forfra.'); }
  }
  function write(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch { throw new Error('Ændringen kunne ikke gemmes. Kontrollér browserens lagerplads og tilladelser.'); }
    return state;
  }
  const current = state => state.members.find(member => member.id === localStorage.getItem(MEMBER));
  function memberRequired(state) {
    const member = current(state);
    if (!member) throw new Error('Vælg et visningsnavn under “Din plads ved bordet” først.');
    if (member.blocked) throw new Error('Dit medlem er blokeret fra at skrive og vurdere.');
    return member;
  }
  const isAdmin = () => sessionStorage.getItem(ADMIN) === 'yes';
  function adminRequired() { if (!isAdmin()) throw new Error('Log ind som administrator først.'); }
  function text(value, min, max, label) {
    const result = String(value ?? '').trim();
    if (result.length < min || result.length > max) throw new Error(`${label} skal være mellem ${min} og ${max} tegn.`);
    return result;
  }
  function filtered(state, value) {
    if (!state.settings.filterEnabled) return [];
    const tokens = value.normalize('NFKC').toLocaleLowerCase('da-DK').match(/[\p{L}\p{N}]+/gu) || [];
    return state.settings.words.filter(word => tokens.includes(word));
  }
  function content(state, member, body, extra = {}) {
    const hits = filtered(state, `${extra.title || ''} ${body}`);
    return { id: id(), memberId: member.id, body, created: new Date().toISOString(), status: hits.length ? 'pending' : 'visible', reports: [], reason: hits.length ? `Automatisk filter: ${hits.join(', ')}` : '', ...extra };
  }
  function join(name) {
    const state = read();
    if (current(state)) throw new Error('Du har allerede en lokal profil.');
    name = text(name, 2, 30, 'Navnet');
    if (state.members.some(member => member.name.toLocaleLowerCase('da-DK') === name.toLocaleLowerCase('da-DK'))) throw new Error('Navnet bruges allerede. Vælg et andet.');
    const member = { id: id(), name, title: 'BMO-ven', role: 'member', blocked: false };
    state.members.push(member);
    // Store identity first, but undo it if saving fails.
    localStorage.setItem(MEMBER, member.id);
    try { write(state); } catch (error) { localStorage.removeItem(MEMBER); throw error; }
    return member;
  }
  function addPost(title, body, category) {
    const state = read(); const member = memberRequired(state);
    if (!categories.includes(category)) throw new Error('Vælg en gyldig kategori.');
    const post = content(state, member, text(body, 5, 2000, 'Opslaget'), { title: text(title, 3, 100, 'Overskriften'), category });
    state.posts.push(post); write(state); return post;
  }
  function addComment(postId, body) {
    const state = read(); const member = memberRequired(state);
    if (!state.posts.some(post => post.id === postId && post.status === 'visible')) throw new Error('Opslaget er ikke længere offentligt.');
    const comment = content(state, member, text(body, 2, 1000, 'Kommentaren'), { postId });
    state.comments.push(comment); write(state); return comment;
  }
  function rate(placeId, value) {
    const state = read(); const member = memberRequired(state);
    if (!Number.isInteger(value) || value < 1 || value > 5 || !state.places.some(place => place.id === placeId)) throw new Error('Vælg en vurdering fra 1 til 5.');
    state.ratings = state.ratings.filter(rating => rating.placeId !== placeId || rating.memberId !== member.id);
    state.ratings.push({ placeId, memberId: member.id, value }); write(state);
  }
  function findContent(state, kind, itemId) {
    if (!['posts', 'comments'].includes(kind)) throw new Error('Ukendt indholdstype.');
    const item = state[kind].find(entry => entry.id === itemId);
    if (!item) throw new Error('Indholdet findes ikke længere.');
    return item;
  }
  function report(kind, itemId) {
    const state = read(); const member = memberRequired(state); const item = findContent(state, kind, itemId);
    if (item.status !== 'visible') throw new Error('Kun offentligt indhold kan anmeldes.');
    if (item.memberId === member.id) throw new Error('Du kan ikke anmelde dit eget indhold.');
    if (item.reports.includes(member.id)) throw new Error('Du har allerede anmeldt dette indhold.');
    item.reports.push(member.id); write(state);
  }
  function moderate(kind, itemId, action) {
    adminRequired(); const state = read(); const item = findContent(state, kind, itemId);
    if (action === 'delete') {
      state[kind] = state[kind].filter(entry => entry.id !== itemId);
      if (kind === 'posts') state.comments = state.comments.filter(comment => comment.postId !== itemId);
    } else {
      if (!['visible','hidden'].includes(action)) throw new Error('Ukendt handling.');
      item.status = action; item.reports = []; item.reason = action === 'hidden' ? 'Skjult af administrator' : '';
    }
    write(state);
  }
  function updateMember(memberId, title, role, blocked) {
    adminRequired(); const state = read(); const member = state.members.find(entry => entry.id === memberId);
    if (!member || !['member','moderator'].includes(role)) throw new Error('Ugyldigt medlem eller rolle.');
    member.title = text(title, 2, 30, 'Titlen'); member.role = role; member.blocked = Boolean(blocked); write(state);
  }
  function updateFilter(enabled, words) {
    adminRequired(); const state = read();
    const input = text(words, 0, 2000, 'Ordlisten');
    const list = [...new Set(input.normalize('NFKC').toLocaleLowerCase('da-DK').split(/\r?\n/).map(word => word.trim()).filter(Boolean))];
    if (list.some(word => !/^[\p{L}\p{N}]+$/u.test(word))) throw new Error('Skriv ét ord pr. linje, kun bogstaver og tal.');
    state.settings = { filterEnabled: Boolean(enabled), words: list }; write(state);
  }
  function login(username, password) {
    if (username.trim() !== 'admin' || password !== 'bollemedost') throw new Error('Forkert brugernavn eller adgangskode.');
    sessionStorage.setItem(ADMIN, 'yes');
  }
  const logout = () => sessionStorage.removeItem(ADMIN);
  return { KEY, MEMBER, read, current, join, addPost, addComment, rate, report, moderate, updateMember, updateFilter, login, logout, isAdmin };
})();
