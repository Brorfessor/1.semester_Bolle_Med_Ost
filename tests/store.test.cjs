const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const source = fs.readFileSync(path.join(__dirname,'../store.js'),'utf8') + '\nBMO;';
function storage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key,value) => data.set(key,String(value)), removeItem: key => data.delete(key) };
}
function setup(localStorage = storage()) {
  const sessionStorage = storage();
  const api = vm.runInNewContext(source,{localStorage,sessionStorage,crypto:{randomUUID}});
  return { api, localStorage, sessionStorage };
}
test('requires a member, validates names and content, persists a local identity', () => {
  const { api,localStorage } = setup();
  assert.throws(() => api.addPost('Title','Hello world','Bolle-snak'),/visningsnavn/);
  assert.throws(() => api.join(' '),/Navnet/);
  assert.throws(() => api.join('sofie'),/allerede/);
  const member = api.join('Ny osteven');
  assert.equal(setup(localStorage).api.current(api.read()).id,member.id);
  assert.throws(() => api.join('Other'),/allerede/);
  assert.throws(() => api.addPost('Ok','Valid content','Bolle-snak'),/Overskriften/);
  assert.throws(() => api.addPost('Title','Valid content','Unknown'),/kategori/);
});
test('filter queues whole words in titles and comments, including Danish case folding', () => {
  const { api } = setup(); api.join('Tester');
  const pending = api.addPost('SPAM!','Otherwise fine','Bolle-snak');
  assert.equal(pending.status,'pending');
  const post = api.addPost('Spamfilter','A harmless longer word','Spørgsmål');
  assert.equal(post.status,'visible');
  assert.equal(api.addComment(post.id,'En idiot!').status,'pending');
  assert.throws(() => api.addComment(pending.id,'hello'),/offentligt/);
  api.login('admin','bollemedost'); api.updateFilter(true,'ÆBLE\næble');
  assert.equal(api.read().settings.words.length,1);
  assert.equal(api.addPost('ÆBLE?','En god bolle','Bolle-snak').status,'pending');
  assert.throws(() => api.updateFilter(true,'two words'),/ét ord/);
  api.updateFilter(false,'spam');
  assert.equal(api.addComment(post.id,'spam').status,'visible');
});
test('admin access, approval, reporting, hiding and cascading deletion', () => {
  const { api } = setup(); api.join('Tester');
  assert.throws(() => api.moderate('posts','p4','visible'),/Log ind/);
  assert.throws(() => api.login('admin','wrong'),/Forkert/);
  api.report('posts','p1'); assert.equal(api.read().posts[0].reports.length,1);
  assert.throws(() => api.report('posts','p1'),/allerede/);
  const own = api.addPost('My post','A good post','Bolle-snak');
  assert.throws(() => api.report('posts',own.id),/eget/);
  api.login('admin','bollemedost');
  api.moderate('posts','p4','visible'); assert.equal(api.read().posts.find(p => p.id === 'p4').status,'visible');
  api.moderate('posts','p1','visible'); assert.equal(api.read().posts[0].reports.length,0);
  api.moderate('posts','p1','hidden');
  assert.throws(() => api.addComment('p1','Hello'),/offentligt/);
  api.moderate('posts','p1','delete');
  assert.equal(api.read().comments.some(c => c.postId === 'p1'),false);
  api.logout(); assert.equal(api.isAdmin(),false);
  assert.throws(() => api.updateFilter(false,''),/Log ind/);
});
test('member titles, roles and blocking apply to every contribution', () => {
  const { api } = setup(); const member = api.join('Tester');
  assert.throws(() => api.updateMember(member.id,'Ostekender','member',false),/Log ind/);
  api.login('admin','bollemedost'); api.updateMember(member.id,'Ostekender','moderator',true);
  assert.equal(api.current(api.read()).title,'Ostekender');
  assert.equal(api.current(api.read()).role,'moderator');
  assert.throws(() => api.addPost('Title','Hello world','Bolle-snak'),/blokeret/);
  assert.throws(() => api.addComment('p1','Hello world'),/blokeret/);
  assert.throws(() => api.rate('s1',5),/blokeret/);
  assert.throws(() => api.report('posts','p1'),/blokeret/);
  api.updateMember(member.id,'Osteven','member',false); api.rate('s1',3);
});
test('ratings update one existing vote and reject invalid input', () => {
  const { api,localStorage } = setup(); const member = api.join('Tester');
  api.rate('s1',5); api.rate('s1',2);
  const own = api.read().ratings.filter(r => r.memberId === member.id);
  assert.equal(own.length,1); assert.equal(own[0].value,2);
  assert.equal(setup(localStorage).api.read().ratings.length,4);
  for (const value of [0,6,2.5,NaN]) assert.throws(() => api.rate('s1',value),/1 til 5/);
  assert.throws(() => api.rate('unknown',3),/1 til 5/);
});
test('malformed storage and failed saves produce errors without replacing stored data', () => {
  const { api,localStorage } = setup();
  localStorage.setItem(api.KEY,'broken');
  assert.throws(() => api.read(),/kunne ikke læses/);
  assert.equal(localStorage.getItem(api.KEY),'broken');
  localStorage.removeItem(api.KEY); api.join('Tester');
  const before = localStorage.getItem(api.KEY);
  localStorage.setItem = () => { throw new Error('quota'); };
  assert.throws(() => api.addPost('Title','Hello world','Bolle-snak'),/kunne ikke gemmes/);
  assert.equal(localStorage.getItem(api.KEY),before);
});
