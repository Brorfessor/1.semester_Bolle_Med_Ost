/* Real-browser integration checks using Chromium's DevTools protocol, no dependencies. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createServer } = require('../server.js');
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
const sockets = [];
const errors = [];
async function connect(url) {
  const socket = new WebSocket(url.replace('localhost','127.0.0.1')); sockets.push(socket);
  await new Promise((resolve,reject) => { socket.onopen = resolve; socket.onerror = event => reject(new Error(`DevTools connection failed: ${url}: ${event.message || event.error?.message || 'WebSocket error'}`)); });
  let sequence = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    if (message.id && pending.has(message.id)) {
      const { resolve,reject,timer } = pending.get(message.id); pending.delete(message.id); clearTimeout(timer);
      message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result);
    }
  };
  return (method,params = {}) => new Promise((resolve,reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timeout: ${method}`)); },10000);
    pending.set(id,{resolve,reject,timer}); socket.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(cdp,expression) {
  const result = await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function until(cdp,expression) {
  for (let count = 0; count < 100; count++) { if (await evaluate(cdp,expression)) return; await delay(50); }
  throw new Error(`Condition did not become true: ${expression}`);
}
async function fill(cdp,selector,value) {
  await evaluate(cdp,`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); })()`);
}
const click = (cdp,selector) => evaluate(cdp,`document.querySelector(${JSON.stringify(selector)}).click()`);
const submit = (cdp,selector) => evaluate(cdp,`document.querySelector(${JSON.stringify(selector)}).requestSubmit()`);
async function screenshot(cdp,directory,name) {
  const image = await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await fs.writeFile(path.join(directory,name),Buffer.from(image.data,'base64'));
}
(async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(),'bmo-browser-'));
  const profile = path.join(directory,'profile');
  const server = createServer();
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = spawn(process.env.BMO_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe',[
    '--headless=new','--disable-gpu','--in-process-gpu','--no-sandbox','--no-first-run','--no-default-browser-check',
    '--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'
  ],{windowsHide:true,stdio:['ignore','ignore','pipe']});
  let browserLog = '';
  browser.stderr.on('data',data => { browserLog += data.toString(); });
  let launchError;
  browser.on('error',error => { launchError = error; });
  let browserCDP;
  try {
    let port;
    for (let count = 0; count < 100; count++) {
      if (launchError) throw launchError;
      try { port = (await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]; break; } catch { await delay(100); }
    }
    if (!port) throw new Error('Chrome did not start. Set BMO_BROWSER to a Chromium executable.');
    console.log('Chrome started; connecting to DevTools.');
    const version = await fetch(`http://127.0.0.1:${port}/json/version`).then(response => response.json());
    browserCDP = await connect(version.webSocketDebuggerUrl);
    async function page(filename,selector) {
      const target = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(base+'/'+filename)}`,{method:'PUT'}).then(response => response.json());
      const cdp = await connect(target.webSocketDebuggerUrl);
      await cdp('Runtime.enable'); await cdp('Page.enable');
      await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
      await until(cdp,`!!document.querySelector(${JSON.stringify(selector)})`);
      return cdp;
    }
    // Verify each linked local file is actually served.
    for (const file of ['','community.html','about.html','admin.html','housekeeping.html','shared.css','community.css','about.css','admin.css','store.js','shared.js','community.js','admin.js','about.js']) {
      assert.equal((await fetch(base+'/'+file)).status,200,file);
    }
    assert.equal((await fetch(base+'/.git/config')).status,404);
    console.log('Static files passed; opening Community.');
    const community = await page('community.html','.post-card');
    assert.equal(await evaluate(community,'document.querySelectorAll(".post-card").length'),3);
    await screenshot(community,directory,'community-desktop.png');
    await fill(community,'#member-name','Browser osteven'); await submit(community,'#join-form');
    assert.equal(await evaluate(community,'document.querySelector("#join-form").hidden'),true);
    await fill(community,'#post-title','Min browserbolle'); await fill(community,'#post-body','En rigtig god bolle fra browsertesten.'); await submit(community,'#post-form');
    assert.equal(await evaluate(community,'document.querySelectorAll(".post-card").length'),4);
    await fill(community,'#post-search','Min browserbolle');
    assert.equal(await evaluate(community,'document.querySelectorAll(".post-card").length'),1);
    await fill(community,'#category-filter','Spørgsmål');
    assert.equal(await evaluate(community,'document.querySelectorAll(".post-card").length'),0);
    await fill(community,'#category-filter',''); await fill(community,'#post-search','');
    await click(community,'[data-post="p1"] summary');
    await fill(community,'#reply-p1','En testkommentar fra browseren'); await submit(community,'[data-comment="p1"]');
    assert.equal(await evaluate(community,'document.querySelector("[data-post=p1]").open'),true);
    assert.equal(await evaluate(community,'document.querySelectorAll("[data-post=p1] .comment").length'),2);
    assert.equal(await evaluate(community,'document.querySelector("#reply-p1").value'),'');
    await click(community,'[data-rate="s1"][data-value="5"]'); await click(community,'[data-rate="s1"][data-value="2"]');
    assert.equal(await evaluate(community,'BMO.read().ratings.filter(r => r.memberId === BMO.current(BMO.read()).id).length'),1);
    await click(community,'[data-report="posts"][data-id="p2"]');
    assert.equal(await evaluate(community,'document.querySelector("[data-report=posts][data-id=p2]").disabled'),true);
    // Queue a post and a comment, then verify the admin sees both.
    await fill(community,'#post-title','Spam fra browser'); await fill(community,'#post-body','Et opslag der skal filtreres'); await submit(community,'#post-form');
    const queued = await evaluate(community,'BMO.read().posts.find(p => p.title === "Spam fra browser").id');
    await fill(community,'#reply-p1','spam i en kommentar'); await submit(community,'[data-comment="p1"]');
    await fill(community,'#reply-p1','Min ufærdige kommentar');
    const admin = await page('admin.html','#login-form');
    await fill(admin,'#username','admin'); await fill(admin,'#password','wrong'); await submit(admin,'#login-form');
    assert.match(await evaluate(admin,'document.querySelector("#login-error").textContent'),/Forkert/);
    await fill(admin,'#password','bollemedost'); await submit(admin,'#login-form');
    assert.equal(await evaluate(admin,'document.querySelector("#admin-dashboard").hidden'),false);
    assert.equal(await evaluate(admin,'document.querySelectorAll(".moderation-card").length'),4);
    await click(admin,`[data-action="visible"][data-id="${queued}"]`);
    await until(community,`!document.querySelector('[data-post="${queued}"]').closest('.post-card').querySelector('.post-top .badge.pending')`);
    assert.equal(await evaluate(community,'document.querySelector("#reply-p1").value'),'Min ufærdige kommentar');
    await click(admin,'[data-action="hidden"][data-id="p2"]');
    await until(community,'!document.querySelector("[data-post=p2]")');
    await fill(admin,'#moderation-filter','all');
    await screenshot(admin,directory,'administration-desktop.png');
    // A member's new title and blocked status propagate to an already open community tab.
    const memberId = await evaluate(community,'BMO.current(BMO.read()).id');
    await click(admin,'[data-section="members"]');
    await fill(admin,`#title-${memberId}`,'Super osteven');
    await click(admin,`[data-member="${memberId}"] [name="blocked"]`);
    await submit(admin,`[data-member="${memberId}"]`);
    await until(community,'document.querySelector("#member-status").textContent.includes("Super osteven")');
    await fill(community,'#post-title','Blocked attempt'); await fill(community,'#post-body','This should not be published'); await submit(community,'#post-form');
    assert.equal(await evaluate(community,'BMO.read().posts.some(p => p.title === "Blocked attempt")'),false);
    assert.match(await evaluate(community,'document.querySelector("#notice").textContent'),/blokeret/);
    await click(admin,`[data-member="${memberId}"] [name="blocked"]`); await submit(admin,`[data-member="${memberId}"]`);
    await click(admin,'[data-section="settings"]');
    await fill(admin,'#filter-words','ostetest\nspam'); await submit(admin,'#filter-form');
    await until(community,'BMO.read().settings.words.includes("ostetest")');
    await fill(community,'#post-title','Ostetest indhold'); await fill(community,'#post-body','Det nye filter virker'); await submit(community,'#post-form');
    assert.equal(await evaluate(community,'BMO.read().posts.find(p => p.title === "Ostetest indhold").status'),'pending');
    // Rendering user content must not interpret HTML.
    await fill(community,'#post-title','<img src=x onerror=alert(1)>'); await fill(community,'#post-body','<script>window.injected=true</script>'); await submit(community,'#post-form');
    assert.equal(await evaluate(community,'!!document.querySelector(".post-card h3 img")'),false);
    assert.equal(await evaluate(community,'window.injected === undefined'),true);
    // Narrow layouts must not overflow; exercise the functional controls at phone width too.
    for (const cdp of [community,admin]) {
      await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
      assert.equal(await evaluate(cdp,'document.documentElement.scrollWidth <= window.innerWidth'),true);
    }
    await fill(community,'#post-search','Min browserbolle');
    assert.equal(await evaluate(community,'document.querySelectorAll(".post-card").length'),1);
    await fill(community,'#post-search',''); await screenshot(community,directory,'community-mobile.png');
    const about = await page('about.html','.team-card');
    assert.equal(await evaluate(about,'document.querySelectorAll(".team-card").length'),2);
    await screenshot(about,directory,'about-desktop.png');
    await about('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    assert.equal(await evaluate(about,'document.documentElement.scrollWidth <= window.innerWidth'),true);
    await screenshot(about,directory,'about-mobile.png');
    // Reload keeps profile and content, while logging out removes administration access.
    await community('Page.reload'); await until(community,'!!document.querySelector(".post-card")');
    assert.match(await evaluate(community,'document.querySelector("#member-status").textContent'),/Super osteven/);
    await click(admin,'#logout');
    assert.equal(await evaluate(admin,'document.querySelector("#admin-dashboard").hidden'),true);
    assert.equal(errors.length,0,JSON.stringify(errors));
    console.log('PASS: community, comments, ratings, reports, filtering, admin login, moderation, member management, cross-tab updates, persistence, HTML escaping, and desktop/mobile layouts.');
    console.log(`Screenshots: ${directory}`);
  } catch (error) {
    console.error(browserLog.slice(-4000));
    throw error;
  } finally {
    if (browserCDP) { try { await browserCDP('Browser.close'); } catch {} }
    for (const socket of sockets) socket.close();
    browser.kill();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
