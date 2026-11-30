// Sukuria pradinę administratoriaus paskyrą admin / admin (jei jos dar nėra) ir pirmą kartą prisijungus sistema privers pakeisti slaptažodį.
const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');

const db = new Database(path.join(__dirname, 'biblioteka.db'));
db.pragma('foreign_keys = ON');

const vardas = 'admin';
const pradinisSlaptazodis = 'admin';

if (db.prepare('SELECT 1 FROM Naudotojai WHERE vardas = ?').get(vardas)) {
  console.log('Paskyra "admin" jau yra, nieko nekeičiama.');
  process.exit(0);
}

const role = db.prepare("SELECT roles_id FROM Roles WHERE roles_pavadinimas = 'Administratorius'").get();
if (!role) {
  console.error('Lentelėje Roles nėra vaidmens "Administratorius".');
  process.exit(1);
}

db.prepare(
  'INSERT INTO Naudotojai (vardas, slaptazodzio_hash, roles_id, turi_keisti_slaptazodi) VALUES (?, ?, ?, 1)'
).run(vardas, bcrypt.hashSync(pradinisSlaptazodis, 10), role.roles_id);

console.log('Sukurta paskyra admin / admin (reikės pakeisti slaptažodį prisijungus).');
