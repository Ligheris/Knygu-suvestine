const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const db = require('../src/db/connection');
const users = require('../src/db/users');
const books = require('../src/db/books');
const authors = require('../src/db/authors');
const genres = require('../src/db/genres');

let server;
let baseUrl;
let adminId;
let readerId;
const testSuffix = Date.now();
const adminName = `test_admin_${testSuffix}`;
const readerName = `test_reader_${testSuffix}`;
const testPass = 'TestSlaptazodis123!';

function extractCsrf(html) {
  const m = html.match(/name="_csrf"\s+value="([^"]+)"/);
  return m ? m[1] : null;
}

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }
  update(res) {
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of setCookies) {
      const [pair] = c.split(';');
      const idx = pair.indexOf('=');
      if (idx > 0) {
        this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
      }
    }
  }
  header() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }
  async fetch(path, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    const cookieStr = this.header();
    if (cookieStr) headers.Cookie = cookieStr;
    const res = await fetch(`${baseUrl}${path}`, {
      redirect: 'manual',
      ...opts,
      headers
    });
    this.update(res);
    return res;
  }
}

async function loginAs(vardas, slaptazodis) {
  const jar = new CookieJar();
  const loginPage = await jar.fetch('/prisijungimas');
  const html = await loginPage.text();
  const csrf = extractCsrf(html);
  assert.ok(csrf, 'CSRF žetonas turi būti prisijungimo formoje');

  const res = await jar.fetch('/prisijungimas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrf, vardas, slaptazodis })
  });
  assert.equal(res.status, 302);
  return jar;
}

describe('Knygų suvestinė – pagrindiniai ir saugumo testai', () => {
  before(async () => {
    const hash = bcrypt.hashSync(testPass, 4);
    const roles = users.getRoles();
    const adminRole = roles.find((r) => r.roles_pavadinimas === 'Administratorius');
    const readerRole = roles.find((r) => r.roles_pavadinimas === 'Skaitytojas');

    adminId = users.createUser({ vardas: adminName, slaptazodzioHash: hash, rolesId: adminRole.roles_id, turiKeisti: 0 });
    readerId = users.createUser({ vardas: readerName, slaptazodzioHash: hash, rolesId: readerRole.roles_id, turiKeisti: 0 });

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    try { users.deleteUser(adminId); } catch {}
    try { users.deleteUser(readerId); } catch {}
  });

  it('neprisijungęs naudotojas nukreipiamas į /prisijungimas', async () => {
    for (const path of ['/katalogas', '/statistika', '/admin/knygos', '/admin/naudotojai']) {
      const res = await fetch(`${baseUrl}${path}`, { redirect: 'manual' });
      assert.equal(res.status, 302, `${path} turi nukreipti`);
      assert.equal(res.headers.get('location'), '/prisijungimas');
    }
  });

  it('paprastas skaitytojas negali pasiekti /admin/* puslapių (403)', async () => {
    const jar = await loginAs(readerName, testPass);
    const r1 = await jar.fetch('/admin/knygos');
    assert.equal(r1.status, 403);
    const r2 = await jar.fetch('/admin/naudotojai');
    assert.equal(r2.status, 403);
  });

  it('POST užklausa be galiojančio CSRF žetono atmetama (403)', async () => {
    const jar = await loginAs(adminName, testPass);
    const res = await jar.fetch('/admin/knygos/nauja', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: 'netinkamas-zetonas', pavadinimas: 'Test' })
    });
    assert.equal(res.status, 403);
  });

  it('administratorius gali pridėti, redaguoti ir ištrinti knygą', async () => {
    const jar = await loginAs(adminName, testPass);
    const allAuthors = authors.getAuthors();
    const allGenres = genres.getGenres();
    assert.ok(allAuthors.length > 0 && allGenres.length > 0);

    const formRes = await jar.fetch('/admin/knygos/nauja');
    assert.equal(formRes.status, 200);
    const csrf = extractCsrf(await formRes.text());

    const testIsbn = String(testSuffix).slice(-13);
    const createRes = await jar.fetch('/admin/knygos/nauja', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: csrf,
        pavadinimas: 'Testinė knyga',
        isbn: testIsbn,
        leidimoMetai: '2024',
        autoriausId: String(allAuthors[0].autoriaus_id),
        zanroId: String(allGenres[0].zanro_id)
      })
    });
    assert.equal(createRes.status, 302);
    const location = createRes.headers.get('location');
    assert.match(location, /^\/knyga\/\d+$/);
    const bookId = Number(location.split('/').pop());

    // Redaguoti
    const editRes = await jar.fetch(`/admin/knygos/${bookId}/redaguoti`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: csrf,
        pavadinimas: 'Atnaujinta testinė knyga',
        isbn: testIsbn,
        leidimoMetai: '2025',
        autoriausId: String(allAuthors[0].autoriaus_id),
        zanroId: String(allGenres[0].zanro_id)
      })
    });
    assert.equal(editRes.status, 302);
    assert.equal(books.getBookById(bookId).pavadinimas, 'Atnaujinta testinė knyga');

    // Ištrinti
    const delRes = await jar.fetch(`/admin/knygos/${bookId}/istrinti`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: csrf })
    });
    assert.equal(delRes.status, 302);
    assert.equal(books.getBookById(bookId), undefined);
  });

  it('administratorius gali sukurti ir ištrinti paskyrą', async () => {
    const jar = await loginAs(adminName, testPass);
    const page = await jar.fetch('/admin/naudotojai');
    assert.equal(page.status, 200);
    const csrf = extractCsrf(await page.text());

    const newUsername = `naujas_${testSuffix}`;
    const readerRole = users.getRoles().find((r) => r.roles_pavadinimas === 'Skaitytojas');

    const createRes = await jar.fetch('/admin/naudotojai/naujas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: csrf,
        vardas: newUsername,
        slaptazodis: 'Laikinas123!',
        rolesId: String(readerRole.roles_id),
        turiKeisti: '1'
      })
    });
    assert.equal(createRes.status, 302);

    const created = users.findByName(newUsername);
    assert.ok(created, 'Naujas naudotojas turi būti sukurtas DB');
    assert.equal(created.turi_keisti_slaptazodi, 1);

    const delRes = await jar.fetch(`/admin/naudotojai/${created.naudotojo_id}/istrinti`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: csrf })
    });
    assert.equal(delRes.status, 302);
    assert.equal(users.findByName(newUsername), undefined);
  });

  it('statistika ir CSV eksportas veikia bei grąžina apskaičiuotus duomenis', async () => {
    const jar = await loginAs(readerName, testPass);
    const statsRes = await jar.fetch('/statistika');
    assert.equal(statsRes.status, 200);
    const html = await statsRes.text();
    assert.match(html, /Prieinamumo rodiklis/);
    assert.match(html, /Spausdinti \/ Išsaugoti PDF/);

    const csvRes = await jar.fetch('/statistika/csv');
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get('content-type'), /text\/csv/);
    const csv = await csvRes.text();
    assert.match(csv, /Prieinamumo rodiklis \(%\)/);
  });

  it('katalogo rodinio pasirinkimas įsimenamas slapuke (cookie)', async () => {
    const jar = await loginAs(readerName, testPass);
    const res1 = await jar.fetch('/katalogas?rodinys=lentele');
    assert.equal(res1.status, 200);
    assert.equal(jar.cookies.get('katalogo_rodinys'), 'lentele');
    const html1 = await res1.text();
    assert.match(html1, /<table class="lentele">/);

    // Kitas užklausimas be ?rodinys turi išlaikyti lentelės rodinį iš slapuko
    const res2 = await jar.fetch('/katalogas');
    assert.equal(res2.status, 200);
    const html2 = await res2.text();
    assert.match(html2, /<table class="lentele">/);
  });

  it('administratorius gali pakeisti knygos būseną į Paskolinta ir atgal į Prieinama', async () => {
    const jar = await loginAs(adminName, testPass);
    const allAuthors = authors.getAuthors();
    const allGenres = genres.getGenres();

    const bookId = books.addBook({
      pavadinimas: 'Būsenos testinė knyga',
      isbn: String(testSuffix + 1).slice(-13),
      leidimoMetai: 2024,
      autoriausId: allAuthors[0].autoriaus_id,
      zanroId: allGenres[0].zanro_id
    });

    try {
      const page = await jar.fetch(`/knyga/${bookId}`);
      const csrf = extractCsrf(await page.text());
      assert.equal(books.getBookById(bookId).prieinama, 1);

      // Paskolinti
      const r1 = await jar.fetch(`/admin/knygos/${bookId}/busena`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ _csrf: csrf, gristi: 'knyga' })
      });
      assert.equal(r1.status, 302);
      assert.equal(books.getBookById(bookId).prieinama, 0);

      // Grąžinti
      const r2 = await jar.fetch(`/admin/knygos/${bookId}/busena`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ _csrf: csrf, gristi: 'knyga' })
      });
      assert.equal(r2.status, 302);
      assert.equal(books.getBookById(bookId).prieinama, 1);
    } finally {
      db.prepare('DELETE FROM Paskolinimai WHERE knygos_id = ?').run(bookId);
      books.deleteBook(bookId);
    }
  });
});
