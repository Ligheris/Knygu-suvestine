// Atstato duomenų bazės paskyras į pradinę („fresh“) būseną:
// 1. palieka tik paskyrą admin / admin 
// 2. ištrina visus paskolintus įrašus
const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');

const db = new Database(path.join(__dirname, 'biblioteka.db'));
db.pragma('foreign_keys = ON');

const reset = db.transaction(() => {
  db.prepare('DELETE FROM Paskolinimai').run();
  db.prepare('DELETE FROM Naudotojai').run();

  const adminRole = db.prepare("SELECT roles_id FROM Roles WHERE roles_pavadinimas = 'Administratorius'").get();
  if (!adminRole) {
    throw new Error('Lentelėje Roles nerastas vaidmuo "Administratorius".');
  }

  db.prepare(
    'INSERT INTO Naudotojai (vardas, slaptazodzio_hash, roles_id, turi_keisti_slaptazodi) VALUES (?, ?, ?, 1)'
  ).run('admin', bcrypt.hashSync('admin', 10), adminRole.roles_id);
});

reset();

console.log('Duomenų bazė atstatyta į pradinę būseną:');
console.log('- Naudotojai:', db.prepare('SELECT naudotojo_id, vardas, roles_id, turi_keisti_slaptazodi FROM Naudotojai').all());
console.log('- Knygos:', db.prepare('SELECT COUNT(*) AS kiekis FROM Knygos').get().kiekis);
console.log('- Autoriai:', db.prepare('SELECT COUNT(*) AS kiekis FROM Autoriai').get().kiekis);
console.log('- Žanrai:', db.prepare('SELECT COUNT(*) AS kiekis FROM Zanrai').get().kiekis);
