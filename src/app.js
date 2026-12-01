const express = require('express');
const session = require('express-session');
const path = require('path');
const books = require('./db/books');
const genres = require('./db/genres');
const authRoutes = require('./routes/auth');
const { csrfToken, attachUser, forcePasswordChange, requireSiteLogin } = require('./middleware/auth');

const app = express();
const PORT = 3000;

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

  res.render('katalogas', {
    knygos: books.searchBooks(filtrai),
    zanrai: genres.getGenres(),
    filtrai
  });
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
  res.render('knyga', { knyga });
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

app.listen(PORT, () => {
  console.log(`Serveris veikia: http://localhost:${PORT}`);
});