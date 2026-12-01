const express = require('express');
const bcrypt = require('bcrypt');
const users = require('../db/users');
const { requireLogin, verifyCsrf } = require('../middleware/auth');

const router = express.Router();

// Lyginama, kai vardo nėra, kad atsakymo laikas neišduotų, ar toks naudotojas egzistuoja
const DUMMY_HASH = bcrypt.hashSync('nera-tokio-naudotojo', 10);

const MIN_VARDO = 3;
const MAX_VARDO = 50;
const MIN_SLAPTAZODZIO = 8;
const MAX_SLAPTAZODZIO = 72;

function flash(req, tipas, tekstas) {
  req.session.flash = { tipas, tekstas };
}

router.get('/prisijungimas', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.render('prisijungimas', { klaida: null, vardas: '' });
});

router.post('/prisijungimas', verifyCsrf, async (req, res, next) => {
  try {
    const vardas = String(req.body.vardas || '').trim();
    const slaptazodis = String(req.body.slaptazodis || '');

    const naudotojas = users.findByName(vardas);
    const hash = naudotojas ? naudotojas.slaptazodzio_hash : DUMMY_HASH;
    const tinka = await bcrypt.compare(slaptazodis, hash);

    if (!naudotojas || !tinka) {
      return res.status(401).render('prisijungimas', {
        klaida: 'Neteisingas vardas arba slaptažodis.',
        vardas
      });
    }

    // Nauja sesija po prisijungimo (apsauga nuo sesijos fiksavimo)
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.user = {
        id: naudotojas.naudotojo_id,
        vardas: naudotojas.vardas,
        role: naudotojas.roles_pavadinimas,
        turiKeisti: naudotojas.turi_keisti_slaptazodi === 1
      };
      res.redirect(naudotojas.turi_keisti_slaptazodi === 1 ? '/paskyra' : '/');
    });
  } catch (err) {
    next(err);
  }
});

router.post('/atsijungimas', verifyCsrf, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('sid');
    res.redirect('/');
  });
});

router.get('/paskyra', requireLogin, (req, res) => {
  const pranesimas = req.session.flash || null;
  delete req.session.flash;
  res.render('paskyra', { pranesimas, minSlaptazodzio: MIN_SLAPTAZODZIO });
});

router.post('/paskyra/vardas', requireLogin, verifyCsrf, (req, res, next) => {
  try {
    const vardas = String(req.body.vardas || '').trim();

    if (vardas.length < MIN_VARDO || vardas.length > MAX_VARDO) {
      flash(req, 'klaida', `Vardas turi būti nuo ${MIN_VARDO} iki ${MAX_VARDO} simbolių.`);
      return res.redirect('/paskyra');
    }

    try {
      users.updateName(req.session.user.id, vardas);
    } catch (err) {
      if (String(err.code).startsWith('SQLITE_CONSTRAINT')) {
        flash(req, 'klaida', 'Toks vardas jau užimtas.');
        return res.redirect('/paskyra');
      }
      throw err;
    }

    req.session.user.vardas = vardas;
    flash(req, 'sekme', 'Vardas pakeistas.');
    res.redirect('/paskyra');
  } catch (err) {
    next(err);
  }
});

router.post('/paskyra/slaptazodis', requireLogin, verifyCsrf, async (req, res, next) => {
  try {
    const dabartinis = String(req.body.dabartinis || '');
    const naujas = String(req.body.naujas || '');
    const pakartotas = String(req.body.pakartotas || '');

    const naudotojas = users.getUserById(req.session.user.id);
    const tinka = naudotojas && await bcrypt.compare(dabartinis, naudotojas.slaptazodzio_hash);

    let klaida = null;
    if (!tinka) klaida = 'Dabartinis slaptažodis neteisingas.';
    else if (naujas.length < MIN_SLAPTAZODZIO || naujas.length > MAX_SLAPTAZODZIO) klaida = `Naujas slaptažodis turi būti nuo ${MIN_SLAPTAZODZIO} iki ${MAX_SLAPTAZODZIO} simbolių.`;
    else if (naujas !== pakartotas) klaida = 'Nauji slaptažodžiai nesutampa.';
    else if (naujas === dabartinis) klaida = 'Naujas slaptažodis turi skirtis nuo dabartinio.';

    if (klaida) {
      flash(req, 'klaida', klaida);
      return res.redirect('/paskyra');
    }

    users.updatePassword(naudotojas.naudotojo_id, await bcrypt.hash(naujas, 10));
    req.session.user.turiKeisti = false;
    flash(req, 'sekme', 'Slaptažodis pakeistas.');
    res.redirect('/paskyra');
  } catch (err) {
    next(err);
  }
});

module.exports = router;