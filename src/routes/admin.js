const express = require('express');
const bcrypt = require('bcrypt');
const books = require('../db/books');
const authors = require('../db/authors');
const genres = require('../db/genres');
const users = require('../db/users');
const { requireAdmin, verifyCsrf } = require('../middleware/auth');

const router = express.Router();

const MAX_PAVADINIMO = 200;
const MAX_ISBN = 13;
const MAX_VARDO = 100;
const MAX_ZANRO = 50;
const MIN_NAUDOTOJO_VARDO = 3;
const MAX_NAUDOTOJO_VARDO = 50;
const MIN_SLAPTAZODZIO = 8;
const MAX_SLAPTAZODZIO = 72;

function flash(req, tipas, tekstas) {
  req.session.flash = { tipas, tekstas };
}

function popFlash(req) {
  const pranesimas = req.session.flash || null;
  delete req.session.flash;
  return pranesimas;
}

function parseBookInput(body) {
  const pavadinimas = String(body.pavadinimas || '').trim();
  const isbn = String(body.isbn || '').trim();
  const leidimoMetai = Number.parseInt(body.leidimoMetai, 10);
  const autoriausId = Number.parseInt(body.autoriausId, 10);
  const zanroId = Number.parseInt(body.zanroId, 10);

  let klaida = null;
  const maxMetai = new Date().getFullYear() + 1;

  if (!pavadinimas || pavadinimas.length > MAX_PAVADINIMO) {
    klaida = `Pavadinimas privalomas (iki ${MAX_PAVADINIMO} simbolių).`;
  } else if (!isbn || isbn.length > MAX_ISBN) {
    klaida = `ISBN privalomas (iki ${MAX_ISBN} simbolių).`;
  } else if (!Number.isInteger(leidimoMetai) || leidimoMetai < 1 || leidimoMetai > maxMetai) {
    klaida = `Leidimo metai turi būti sveikasis skaičius nuo 1 iki ${maxMetai}.`;
  } else if (!Number.isInteger(autoriausId) || !authors.getAuthorById(autoriausId)) {
    klaida = 'Pasirinkite galiojantį autorių.';
  } else if (!Number.isInteger(zanroId) || !genres.getGenres().some((g) => g.zanro_id === zanroId)) {
    klaida = 'Pasirinkite galiojantį žanrą.';
  }

  return {
    klaida,
    duomenys: {
      pavadinimas,
      isbn,
      leidimoMetai: Number.isInteger(leidimoMetai) ? leidimoMetai : '',
      autoriausId: Number.isInteger(autoriausId) ? autoriausId : '',
      zanroId: Number.isInteger(zanroId) ? zanroId : ''
    }
  };
}

function renderBookForm(res, { rezimas, knygosId = null, forma, klaida = null, status = 200 }) {
  return res.status(status).render('admin/knyga_forma', {
    rezimas,
    knygosId,
    forma,
    klaida,
    autoriai: authors.getAuthors(),
    zanrai: genres.getGenres()
  });
}

router.use('/admin', requireAdmin);

router.get('/admin/knygos', (req, res) => {
  res.render('admin/knygos', {
    knygos: books.getBooks(),
    autoriai: authors.getAuthors(),
    zanrai: genres.getGenres(),
    pranesimas: popFlash(req)
  });
});

router.get('/admin/knygos/nauja', (req, res) => {
  renderBookForm(res, {
    rezimas: 'nauja',
    forma: { pavadinimas: '', isbn: '', leidimoMetai: '', autoriausId: '', zanroId: '' }
  });
});

router.post('/admin/knygos/nauja', verifyCsrf, (req, res, next) => {
  try {
    const { klaida, duomenys } = parseBookInput(req.body);
    if (klaida) {
      return renderBookForm(res, { rezimas: 'nauja', forma: duomenys, klaida, status: 400 });
    }

    try {
      const naujasId = books.addBook(duomenys);
      flash(req, 'sekme', `Knyga „${duomenys.pavadinimas}“ pridėta.`);
      return res.redirect(`/knyga/${naujasId}`);
    } catch (err) {
      if (String(err.code).startsWith('SQLITE_CONSTRAINT')) {
        return renderBookForm(res, {
          rezimas: 'nauja',
          forma: duomenys,
          klaida: 'Knyga su tokiu ISBN jau egzistuoja.',
          status: 400
        });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

router.get('/admin/knygos/:id/redaguoti', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const knyga = Number.isInteger(id) ? books.getBookById(id) : null;

  if (!knyga) {
    return res.status(404).render('klaida', {
      pavadinimas: 'Knyga nerasta',
      zinute: 'Tokios knygos kataloge nėra.'
    });
  }

  renderBookForm(res, {
    rezimas: 'redaguoti',
    knygosId: knyga.knygos_id,
    forma: {
      pavadinimas: knyga.pavadinimas,
      isbn: knyga.ISBN,
      leidimoMetai: knyga.leidimo_metai,
      autoriausId: knyga.autoriaus_id,
      zanroId: knyga.zanro_id
    }
  });
});

router.post('/admin/knygos/:id/redaguoti', verifyCsrf, (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const knyga = Number.isInteger(id) ? books.getBookById(id) : null;

    if (!knyga) {
      return res.status(404).render('klaida', {
        pavadinimas: 'Knyga nerasta',
        zinute: 'Tokios knygos kataloge nėra.'
      });
    }

    const { klaida, duomenys } = parseBookInput(req.body);
    if (klaida) {
      return renderBookForm(res, {
        rezimas: 'redaguoti',
        knygosId: id,
        forma: duomenys,
        klaida,
        status: 400
      });
    }

    try {
      books.updateBook(id, duomenys);
      flash(req, 'sekme', `Knygos „${duomenys.pavadinimas}“ duomenys atnaujinti.`);
      return res.redirect(`/knyga/${id}`);
    } catch (err) {
      if (String(err.code).startsWith('SQLITE_CONSTRAINT')) {
        return renderBookForm(res, {
          rezimas: 'redaguoti',
          knygosId: id,
          forma: duomenys,
          klaida: 'Kita knyga su tokiu ISBN jau egzistuoja.',
          status: 400
        });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

router.post('/admin/knygos/:id/istrinti', verifyCsrf, (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const knyga = Number.isInteger(id) ? books.getBookById(id) : null;
    const gristiI = req.body.gristi === 'katalogas' ? '/katalogas' : '/admin/knygos';

    if (!knyga) {
      flash(req, 'klaida', 'Knyga nerasta.');
      return res.redirect(gristiI);
    }

    try {
      books.deleteBook(id);
      flash(req, 'sekme', `Knyga „${knyga.pavadinimas}“ ištrinta.`);
      return res.redirect(gristiI);
    } catch (err) {
      if (String(err.code).startsWith('SQLITE_CONSTRAINT')) {
        flash(req, 'klaida', 'Negalima ištrinti knygos, nes ji turi paskolinimų įrašų.');
        return res.redirect(req.body.gristi === 'knyga' ? `/knyga/${id}` : gristiI);
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

router.post('/admin/knygos/:id/busena', verifyCsrf, (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const knyga = Number.isInteger(id) ? books.getBookById(id) : null;
    const gristiI = req.body.gristi === 'katalogas'
      ? '/katalogas'
      : (req.body.gristi === 'knyga' ? `/knyga/${id}` : '/admin/knygos');

    if (!knyga) {
      flash(req, 'klaida', 'Knyga nerasta.');
      return res.redirect(gristiI === `/knyga/${id}` ? '/katalogas' : gristiI);
    }

    const naujaBusena = books.toggleBookLoan(id, req.session.user.id);
    flash(
      req,
      'sekme',
      naujaBusena === 'Paskolinta'
        ? `Knyga „${knyga.pavadinimas}“ pažymėta kaip paskolinta.`
        : `Knyga „${knyga.pavadinimas}“ pažymėta kaip grąžinta (prieinama).`
    );
    res.redirect(gristiI);
  } catch (err) {
    next(err);
  }
});

router.post('/admin/autoriai/naujas', verifyCsrf, (req, res, next) => {
  try {
    const vardas = String(req.body.vardas || '').trim();
    const pavarde = String(req.body.pavarde || '').trim();

    if (!vardas || !pavarde || vardas.length > MAX_VARDO || pavarde.length > MAX_VARDO) {
      flash(req, 'klaida', `Autoriaus vardas ir pavardė privalomi (iki ${MAX_VARDO} simbolių).`);
      return res.redirect('/admin/knygos');
    }

    authors.addAuthor({ vardas, pavarde });
    flash(req, 'sekme', `Autorius „${vardas} ${pavarde}“ pridėtas.`);
    res.redirect('/admin/knygos');
  } catch (err) {
    next(err);
  }
});

router.post('/admin/autoriai/:id/istrinti', verifyCsrf, (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      flash(req, 'klaida', 'Neteisingas autoriaus ID.');
      return res.redirect('/admin/knygos');
    }

    try {
      authors.deleteAuthor(id);
      flash(req, 'sekme', 'Autorius ištrintas.');
    } catch (err) {
      if (String(err.code).startsWith('SQLITE_CONSTRAINT')) {
        flash(req, 'klaida', 'Negalima ištrinti autoriaus, nes jam priskirta knygų.');
      } else {
        throw err;
      }
    }
    res.redirect('/admin/knygos');
  } catch (err) {
    next(err);
  }
});

router.post('/admin/zanrai/naujas', verifyCsrf, (req, res, next) => {
  try {
    const pavadinimas = String(req.body.zanroPavadinimas || '').trim();

    if (!pavadinimas || pavadinimas.length > MAX_ZANRO) {
      flash(req, 'klaida', `Žanro pavadinimas privalomas (iki ${MAX_ZANRO} simbolių).`);
      return res.redirect('/admin/knygos');
    }

    try {
      genres.addGenre(pavadinimas);
      flash(req, 'sekme', `Žanras „${pavadinimas}“ pridėtas.`);
    } catch (err) {
      if (String(err.code).startsWith('SQLITE_CONSTRAINT')) {
        flash(req, 'klaida', 'Toks žanras jau egzistuoja.');
      } else {
        throw err;
      }
    }
    res.redirect('/admin/knygos');
  } catch (err) {
    next(err);
  }
});

router.post('/admin/zanrai/:id/istrinti', verifyCsrf, (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      flash(req, 'klaida', 'Neteisingas žanro ID.');
      return res.redirect('/admin/knygos');
    }

    try {
      genres.deleteGenre(id);
      flash(req, 'sekme', 'Žanras ištrintas.');
    } catch (err) {
      if (String(err.code).startsWith('SQLITE_CONSTRAINT')) {
        flash(req, 'klaida', 'Negalima ištrinti žanro, nes jam priskirta knygų.');
      } else {
        throw err;
      }
    }
    res.redirect('/admin/knygos');
  } catch (err) {
    next(err);
  }
});

router.get('/admin/naudotojai', (req, res) => {
  res.render('admin/naudotojai', {
    naudotojai: users.getUsers(),
    roles: users.getRoles(),
    minSlaptazodzio: MIN_SLAPTAZODZIO,
    pranesimas: popFlash(req)
  });
});

router.post('/admin/naudotojai/naujas', verifyCsrf, async (req, res, next) => {
  try {
    const vardas = String(req.body.vardas || '').trim();
    const slaptazodis = String(req.body.slaptazodis || '');
    const rolesId = Number.parseInt(req.body.rolesId, 10);
    const turiKeisti = req.body.turiKeisti === '1';

    const roles = users.getRoles();
    let klaida = null;

    if (vardas.length < MIN_NAUDOTOJO_VARDO || vardas.length > MAX_NAUDOTOJO_VARDO) {
      klaida = `Naudotojo vardas turi būti nuo ${MIN_NAUDOTOJO_VARDO} iki ${MAX_NAUDOTOJO_VARDO} simbolių.`;
    } else if (slaptazodis.length < MIN_SLAPTAZODZIO || slaptazodis.length > MAX_SLAPTAZODZIO) {
      klaida = `Slaptažodis turi būti nuo ${MIN_SLAPTAZODZIO} iki ${MAX_SLAPTAZODZIO} simbolių.`;
    } else if (!Number.isInteger(rolesId) || !roles.some((r) => r.roles_id === rolesId)) {
      klaida = 'Pasirinkite galiojantį vaidmenį.';
    }

    if (klaida) {
      flash(req, 'klaida', klaida);
      return res.redirect('/admin/naudotojai');
    }

    try {
      const hash = await bcrypt.hash(slaptazodis, 10);
      users.createUser({ vardas, slaptazodzioHash: hash, rolesId, turiKeisti });
      flash(req, 'sekme', `Paskyra „${vardas}“ sukurta.`);
    } catch (err) {
      if (String(err.code).startsWith('SQLITE_CONSTRAINT')) {
        flash(req, 'klaida', 'Naudotojas tokiu vardu jau egzistuoja.');
      } else {
        throw err;
      }
    }
    res.redirect('/admin/naudotojai');
  } catch (err) {
    next(err);
  }
});

router.post('/admin/naudotojai/:id/istrinti', verifyCsrf, (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      flash(req, 'klaida', 'Neteisingas naudotojo ID.');
      return res.redirect('/admin/naudotojai');
    }

    if (id === req.session.user.id) {
      flash(req, 'klaida', 'Negalite ištrinti savo paties paskyros.');
      return res.redirect('/admin/naudotojai');
    }

    const naudotojas = users.getUserById(id);
    if (!naudotojas) {
      flash(req, 'klaida', 'Naudotojas nerastas.');
      return res.redirect('/admin/naudotojai');
    }

    if (naudotojas.roles_pavadinimas === 'Administratorius' && users.countAdmins() <= 1) {
      flash(req, 'klaida', 'Negalima ištrinti paskutinio administratoriaus.');
      return res.redirect('/admin/naudotojai');
    }

    try {
      users.deleteUser(id);
      flash(req, 'sekme', `Naudotojas „${naudotojas.vardas}“ ištrintas.`);
    } catch (err) {
      if (String(err.code).startsWith('SQLITE_CONSTRAINT')) {
        flash(req, 'klaida', 'Negalima ištrinti naudotojo, nes jis turi paskolinimų įrašų.');
      } else {
        throw err;
      }
    }
    res.redirect('/admin/naudotojai');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
