// Vienkartinis skriptas, kuris esamus paprasto teksto slaptažodžius dabartinėje duomenų bazėje pakeičia bcrypt maišomis.
const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');

const db = new Database(path.join(__dirname, 'biblioteka.db'));
const naudotojai = db.prepare('SELECT naudotojo_id, slaptazodzio_hash FROM Naudotojai').all();
const atnaujinti = db.prepare('UPDATE Naudotojai SET slaptazodzio_hash = ? WHERE naudotojo_id = ?');

let pakeista = 0;
for (const n of naudotojai) {
  if (n.slaptazodzio_hash.startsWith('$2')) continue;
  atnaujinti.run(bcrypt.hashSync(n.slaptazodzio_hash, 10), n.naudotojo_id);
  pakeista++;
}
console.log(`Slaptažodžiai užmaišyti: ${pakeista}`);
