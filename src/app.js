const express = require('express');
const session = require('express-session');
const path = require('path');
const books = require('./db/books');
const genres = require('./db/genres');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const { csrfToken, attachUser, forcePasswordChange, requireSiteLogin } = require('./middleware/auth');

const app = express();
const PORT = 3000;

function parseCookies(header) {
  const result = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.urlencoded({ extended: false }));

app.use(session({
  name: 'sid',
  secret: process.env.SESSION_SECRET || 'vystymo-slaptas-raktas-pakeisti-gamyboje',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 2 }
}));

app.use(csrfToken);
app.use(attachUser);
app.use(forcePasswordChange);
app.use(requireSiteLogin);

app.use(authRoutes);
app.use(adminRoutes);

app.get('/', (req, res) => {
  res.render('index');
});

app.get('/katalogas', (req, res) => {
  const q = req.query;
  const filtrai = {
    pavadinimas: String(q.pavadinimas || '').trim(),
    autorius: String(q.autorius || '').trim(),
    zanroId: Number.parseInt(q.zanroId, 10) || '',
    metaiNuo: Number.parseInt(q.metaiNuo, 10) || '',
    metaiIki: Number.parseInt(q.metaiIki, 10) || ''
  };

  const pranesimas = req.session.flash || null;
  delete req.session.flash;

  const cookies = parseCookies(req.headers.cookie);
  let rodinys = cookies.katalogo_rodinys === 'lentele' ? 'lentele' : 'korteles';
  if (q.rodinys === 'korteles' || q.rodinys === 'lentele') {
    rodinys = q.rodinys;
    res.cookie('katalogo_rodinys', rodinys, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24 * 30
    });
  }

  res.render('katalogas', {
    knygos: books.searchBooks(filtrai),
    zanrai: genres.getGenres(),
    filtrai,
    pranesimas,
    rodinys
  });
});

app.get('/statistika', (req, res) => {
  res.render('statistika', {
    stats: books.getStatistics(),
    sugeneruota: new Date().toLocaleString('lt-LT')
  });
});

app.get('/statistika/csv', (req, res) => {
  const stats = books.getStatistics();
  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Rodiklis', 'Reikšmė'].map(escapeCsv).join(','),
    ['Viso knygų', stats.visoKnygu].map(escapeCsv).join(','),
    ['Prieinamų knygų', stats.prieinamuKnygu].map(escapeCsv).join(','),
    ['Paskolintų knygų', stats.paskolintuKnygu].map(escapeCsv).join(','),
    ['Prieinamumo rodiklis (%)', `${stats.prieinamumoProcentas}%`].map(escapeCsv).join(','),
    ['Vidutiniai leidimo metai', stats.vidutiniaiMetai ?? '-'].map(escapeCsv).join(','),
    ['Seniausi leidimo metai', stats.seniausiMetai ?? '-'].map(escapeCsv).join(','),
    ['Naujausi leidimo metai', stats.naujausiMetai ?? '-'].map(escapeCsv).join(','),
    ['Autorių skaičius', stats.autoriuKiekis].map(escapeCsv).join(','),
    ['Žanrų skaičius', stats.zanruKiekis].map(escapeCsv).join(','),
    '',
    ['Žanras', 'Viso knygų', 'Prieinamos', 'Paskolintos'].map(escapeCsv).join(','),
    ...stats.pagalZanrus.map((z) => [z.zanro_pavadinimas, z.viso, z.prieinama, z.paskolinta].map(escapeCsv).join(','))
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="knygu-statistika.csv"');
  res.send('\uFEFF' + lines.join('\r\n'));
});

app.get('/knyga/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const knyga = Number.isInteger(id) ? books.getBookById(id) : null;

  if (!knyga) {
    return res.status(404).render('klaida', {
      pavadinimas: 'Knyga nerasta',
      zinute: 'Tokios knygos kataloge nėra.'
    });
  }
  const pranesimas = req.session.flash || null;
  delete req.session.flash;
  res.render('knyga', { knyga, pranesimas });
});

app.use((req, res) => {
  res.status(404).render('klaida', {
    pavadinimas: 'Puslapis nerastas',
    zinute: 'Toks puslapis neegzistuoja.'
  });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('klaida', {
    pavadinimas: 'Įvyko klaida',
    zinute: 'Atsiprašome, įvyko netikėta klaida. Bandykite dar kartą vėliau.'
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Serveris veikia: http://localhost:${PORT}`);
  });
}

module.exports = app;