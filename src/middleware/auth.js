const crypto = require('crypto');

function csrfToken(req, res, next) {
  if (!req.session.csrf) {
    req.session.csrf = crypto.randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrf;
  next();
}

function verifyCsrf(req, res, next) {
  const gautas = String((req.body && req.body._csrf) || '');
  const tikras = String(req.session.csrf || '');
  const a = Buffer.from(gautas);
  const b = Buffer.from(tikras);
  if (a.length === 0 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).render('klaida', {
      pavadinimas: 'Užklausa atmesta',
      zinute: 'Neteisingas formos žetonas. Grįžkite atgal, atnaujinkite puslapį ir bandykite dar kartą.'
    });
  }
  next();
}

function attachUser(req, res, next) {
  res.locals.user = req.session.user || null;
  res.locals.currentPath = req.path;
  next();
}

function forcePasswordChange(req, res, next) {
  const u = req.session.user;
  if (u && u.turiKeisti && !req.path.startsWith('/paskyra') && req.path !== '/atsijungimas') {
    return res.redirect('/paskyra');
  }
  next();
}

function requireSiteLogin(req, res, next) {
  if (!req.session.user && req.path !== '/prisijungimas') {
    return res.redirect('/prisijungimas');
  }
  next();
}

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/prisijungimas');
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/prisijungimas');
  }
  if (req.session.user.role !== 'Administratorius') {
    return res.status(403).render('klaida', {
      pavadinimas: 'Prieiga uždrausta',
      zinute: 'Šis puslapis skirtas tik administratoriams.'
    });
  }
  next();
}

module.exports = {
  csrfToken, verifyCsrf, attachUser, forcePasswordChange,
  requireSiteLogin, requireLogin, requireAdmin
};