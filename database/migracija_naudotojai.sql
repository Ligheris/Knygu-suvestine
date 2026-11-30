PRAGMA foreign_keys = OFF;

CREATE TABLE Naudotojai_nauja (
  naudotojo_id INTEGER PRIMARY KEY AUTOINCREMENT,
  vardas VARCHAR(50) NOT NULL UNIQUE COLLATE NOCASE CHECK (length(vardas) BETWEEN 3 AND 50),
  slaptazodzio_hash VARCHAR(150) NOT NULL CHECK (length(slaptazodzio_hash) <= 150),
  roles_id INTEGER NOT NULL,
  FOREIGN KEY (roles_id) REFERENCES Roles(roles_id)
);

INSERT INTO Naudotojai_nauja (naudotojo_id, vardas, slaptazodzio_hash, roles_id)
SELECT naudotojo_id, vardas, slaptazodis, roles_id FROM Naudotojai;

DROP TABLE Naudotojai;
ALTER TABLE Naudotojai_nauja RENAME TO Naudotojai;

COMMIT;
PRAGMA foreign_keys = ON;
PRAGMA foreign_key_check;
