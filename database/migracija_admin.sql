
ALTER TABLE Naudotojai
  ADD COLUMN turi_keisti_slaptazodi INTEGER NOT NULL DEFAULT 0 CHECK (turi_keisti_slaptazodi IN (0, 1));
