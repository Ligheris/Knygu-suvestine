const db = require('./connection');

function findByName(vardas) {
  return db.prepare(`
    SELECT Naudotojai.naudotojo_id, Naudotojai.vardas, Naudotojai.slaptazodzio_hash,
           Naudotojai.turi_keisti_slaptazodi, Roles.roles_pavadinimas
    FROM Naudotojai
    JOIN Roles ON Naudotojai.roles_id = Roles.roles_id
    WHERE Naudotojai.vardas = ?
  `).get(vardas);
}

function getUserById(id) {
  return db.prepare(`
    SELECT Naudotojai.naudotojo_id, Naudotojai.vardas, Naudotojai.slaptazodzio_hash,
           Naudotojai.turi_keisti_slaptazodi, Roles.roles_pavadinimas
    FROM Naudotojai
    JOIN Roles ON Naudotojai.roles_id = Roles.roles_id
    WHERE Naudotojai.naudotojo_id = ?
  `).get(id);
}

function getUsers() {
  return db.prepare(`
    SELECT Naudotojai.naudotojo_id, Naudotojai.vardas, Roles.roles_pavadinimas
    FROM Naudotojai
    JOIN Roles ON Naudotojai.roles_id = Roles.roles_id
    ORDER BY Naudotojai.vardas
  `).all();
}

function getRoles() {
  return db.prepare('SELECT roles_id, roles_pavadinimas FROM Roles ORDER BY roles_id').all();
}

function createUser({ vardas, slaptazodzioHash, rolesId, turiKeisti = 0 }) {
  return db.prepare(
    'INSERT INTO Naudotojai (vardas, slaptazodzio_hash, roles_id, turi_keisti_slaptazodi) VALUES (?, ?, ?, ?)'
  ).run(vardas, slaptazodzioHash, rolesId, turiKeisti ? 1 : 0).lastInsertRowid;
}

function updatePassword(id, slaptazodzioHash) {
  return db.prepare(
    'UPDATE Naudotojai SET slaptazodzio_hash = ?, turi_keisti_slaptazodi = 0 WHERE naudotojo_id = ?'
  ).run(slaptazodzioHash, id);
}

function resetPassword(id, slaptazodzioHash) {
  return db.prepare(
    'UPDATE Naudotojai SET slaptazodzio_hash = ?, turi_keisti_slaptazodi = 1 WHERE naudotojo_id = ?'
  ).run(slaptazodzioHash, id);
}

function updateName(id, vardas) {
  return db.prepare('UPDATE Naudotojai SET vardas = ? WHERE naudotojo_id = ?').run(vardas, id);
}

function countAdmins() {
  return db.prepare(`
    SELECT COUNT(*) AS kiekis FROM Naudotojai
    JOIN Roles ON Naudotojai.roles_id = Roles.roles_id
    WHERE Roles.roles_pavadinimas = 'Administratorius'
  `).get().kiekis;
}

function updateRole(id, rolesId) {
  return db.prepare('UPDATE Naudotojai SET roles_id = ? WHERE naudotojo_id = ?').run(rolesId, id);
}

// Išmeta klaidą, jei naudotojas turi paskolinimų
function deleteUser(id) {
  return db.prepare('DELETE FROM Naudotojai WHERE naudotojo_id = ?').run(id);
}

module.exports = {
  findByName, getUserById, getUsers, getRoles, createUser,
  updatePassword, resetPassword, updateName, countAdmins, updateRole, deleteUser
};