const db = require('./connection');

const BOOK_SELECT = `
  SELECT Knygos.knygos_id, Knygos.pavadinimas, Knygos.ISBN, Knygos.leidimo_metai,
         Knygos.autoriaus_id, Knygos.zanro_id,
         Autoriai.vardas AS autoriaus_vardas, Autoriai.pavarde AS autoriaus_pavarde,
         Zanrai.zanro_pavadinimas,
         NOT EXISTS (
           SELECT 1 FROM Paskolinimai
           WHERE Paskolinimai.knygos_id = Knygos.knygos_id AND Paskolinimai.busena = 'Paskolinta'
         ) AS prieinama
  FROM Knygos
  JOIN Autoriai ON Knygos.autoriaus_id = Autoriai.autoriaus_id
  JOIN Zanrai ON Knygos.zanro_id = Zanrai.zanro_id
`;

function getBooks() {
  return db.prepare(`${BOOK_SELECT} ORDER BY Knygos.pavadinimas`).all();
}

function getBookById(id) {
  return db.prepare(`${BOOK_SELECT} WHERE Knygos.knygos_id = ?`).get(id);
}

function searchBooks({ pavadinimas, autorius, zanroId, metaiNuo, metaiIki }) {
  const conditions = [];
  const params = [];

  if (pavadinimas) {
    conditions.push('Knygos.pavadinimas LIKE ?');
    params.push(`%${pavadinimas}%`);
  }
  if (autorius) {
    conditions.push("(Autoriai.vardas || ' ' || Autoriai.pavarde) LIKE ?");
    params.push(`%${autorius}%`);
  }
  if (zanroId) {
    conditions.push('Knygos.zanro_id = ?');
    params.push(zanroId);
  }
  if (metaiNuo) {
    conditions.push('Knygos.leidimo_metai >= ?');
    params.push(metaiNuo);
  }
  if (metaiIki) {
    conditions.push('Knygos.leidimo_metai <= ?');
    params.push(metaiIki);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.prepare(`${BOOK_SELECT} ${where} ORDER BY Knygos.pavadinimas`).all(...params);
}

function addBook({ pavadinimas, isbn, leidimoMetai, zanroId, autoriausId }) {
  const info = db.prepare(
    'INSERT INTO Knygos (pavadinimas, ISBN, leidimo_metai, zanro_id, autoriaus_id) VALUES (?, ?, ?, ?, ?)'
  ).run(pavadinimas, isbn, leidimoMetai, zanroId, autoriausId);
  return info.lastInsertRowid;
}

function updateBook(id, { pavadinimas, isbn, leidimoMetai, zanroId, autoriausId }) {
  return db.prepare(
    'UPDATE Knygos SET pavadinimas = ?, ISBN = ?, leidimo_metai = ?, zanro_id = ?, autoriaus_id = ? WHERE knygos_id = ?'
  ).run(pavadinimas, isbn, leidimoMetai, zanroId, autoriausId, id);
}

function deleteBook(id) {
  return db.prepare('DELETE FROM Knygos WHERE knygos_id = ?').run(id);
}

const toggleBookLoan = db.transaction((bookId, userId) => {
  const aktyvus = db.prepare(
    "SELECT paskolinimo_id FROM Paskolinimai WHERE knygos_id = ? AND busena = 'Paskolinta'"
  ).get(bookId);

  if (aktyvus) {
    db.prepare(`
      UPDATE Paskolinimai
      SET busena = 'Grąžinta',
          grazinimo_data = CASE WHEN date('now') >= paskolinimo_data THEN date('now') ELSE paskolinimo_data END
      WHERE knygos_id = ? AND busena = 'Paskolinta'
    `).run(bookId);
    return 'Grąžinta';
  }

  db.prepare(
    "INSERT INTO Paskolinimai (knygos_id, naudotojo_id, paskolinimo_data, busena) VALUES (?, ?, date('now'), 'Paskolinta')"
  ).run(bookId, userId);
  return 'Paskolinta';
});

function getStatistics() {
  const suvestine = db.prepare(`
    SELECT
      COUNT(*) AS visoKnygu,
      SUM(CASE WHEN EXISTS (
        SELECT 1 FROM Paskolinimai
        WHERE Paskolinimai.knygos_id = Knygos.knygos_id AND Paskolinimai.busena = 'Paskolinta'
      ) THEN 1 ELSE 0 END) AS paskolintuKnygu,
      ROUND(AVG(leidimo_metai)) AS vidutiniaiMetai,
      MIN(leidimo_metai) AS seniausiMetai,
      MAX(leidimo_metai) AS naujausiMetai
    FROM Knygos
  `).get();

  const visoKnygu = suvestine.visoKnygu || 0;
  const paskolintuKnygu = suvestine.paskolintuKnygu || 0;
  const prieinamuKnygu = visoKnygu - paskolintuKnygu;
  const prieinamumoProcentas = visoKnygu > 0 ? Math.round((prieinamuKnygu / visoKnygu) * 100) : 0;

  const autoriuKiekis = db.prepare('SELECT COUNT(*) AS kiekis FROM Autoriai').get().kiekis;
  const zanruKiekis = db.prepare('SELECT COUNT(*) AS kiekis FROM Zanrai').get().kiekis;

  const pagalZanrus = db.prepare(`
    SELECT
      Zanrai.zanro_pavadinimas,
      COUNT(Knygos.knygos_id) AS viso,
      SUM(CASE WHEN EXISTS (
        SELECT 1 FROM Paskolinimai
        WHERE Paskolinimai.knygos_id = Knygos.knygos_id AND Paskolinimai.busena = 'Paskolinta'
      ) THEN 1 ELSE 0 END) AS paskolinta
    FROM Zanrai
    LEFT JOIN Knygos ON Zanrai.zanro_id = Knygos.zanro_id
    GROUP BY Zanrai.zanro_id
    ORDER BY viso DESC, Zanrai.zanro_pavadinimas
  `).all().map((z) => ({
    zanro_pavadinimas: z.zanro_pavadinimas,
    viso: z.viso || 0,
    paskolinta: z.paskolinta || 0,
    prieinama: (z.viso || 0) - (z.paskolinta || 0)
  }));

  return {
    visoKnygu,
    prieinamuKnygu,
    paskolintuKnygu,
    prieinamumoProcentas,
    vidutiniaiMetai: suvestine.vidutiniaiMetai || null,
    seniausiMetai: suvestine.seniausiMetai || null,
    naujausiMetai: suvestine.naujausiMetai || null,
    autoriuKiekis,
    zanruKiekis,
    pagalZanrus
  };
}

module.exports = { getBooks, getBookById, searchBooks, addBook, updateBook, deleteBook, toggleBookLoan, getStatistics };