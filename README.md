# Knygų suvestinė

Mažos bibliotekos knygų katalogo, paieškos, statistikos ir administravimo žiniatinklio aplikacija. Sistema leidžia skaitytojams ieškoti knygų ir peržiūrėti suvestines, o administratoriams - valdyti knygas, autorius, žanrus, paskolinimų būsenas bei naudotojų paskyras.

## Komanda ir atsakomybės

- **Emilis Skaržinskas** (`emilis.skarzinskas@knf.stud.vu.lt`) – front-end su serveriu ir ataskaita.
- **Domantas Stankus** (`domantas.stankus@knf.stud.vu.lt`) – DB ir ataskaita.

## Technologijų rinkinys ir priklausomybės

- **Node.js** (rekomenduojama 20+ versija)
- **Express** (`^5.3.0`) – HTTP serveris ir maršrutizavimas
- **EJS** (`^7.0.2`) – serverio pusės HTML šablonai
- **better-sqlite3** (`^13.2.0`) – SQLite duomenų bazės sąsaja
- **express-session** (`^1.19.0`) – sesijų valdymas
- **bcrypt** (`^6.0.0`) – slaptažodžių maiša

## Diegimas ir paleidimas

1. Atsisiųskite projektą ir pereikite į jo aplanką:
   ```bash
   cd Knygu_suvestine
   ```
2. Įdiekite priklausomybes:
   ```bash
   npm install
   ```
3. (Pasirinktinai) Aplinkos kintamieji:
   - `SESSION_SECRET` – sesijos pasirašymo raktas (jei nenurodytas, naudojamas numatytasis kūrimo raktas).
4. Duomenų bazė (`database/biblioteka.db`) jau pridėta prie projekto su pradiniais duomenimis (knygomis, autoriais, žanrais ir pradine administratoriaus paskyra). Jei norite atstatyti paskyras į pradinę būseną(kurioje vistiek bus sios knygos, autoriai ir pan., todėl reikės juos asmeniškai ištrinti):
   ```bash
   npm run db:reset
   ```
   Papildomai galima sukurti pradinę `admin` paskyrą ir per `node database/create-admin.js`.
5. Paleiskite serverį:
   ```bash
   npm start
   ```
6. Atidarykite naršyklėje: `http://localhost:3000`

## Galimų diegimo problemų sprendimas
1. Nepavyksta įvykdyti npm install
   Jeigu diegiant projekto paketus pasirodo klaida:
   ```bash
   Could not find any Python installation to use
   ```
   arba klaida, susijusi su `better-sqlite3` ir `node-gyp`, gali būti, kad kompiuteryje nėra tinkamai įdiegtos Python aplinkos.
2. Sprendimo eiga (Windows):
   1. Atsisiųskite Python 3.12 (64-bit) iš oficialios svetainės: https://www.python.org/downloads/release/python-31210/
   2. Puslapio skiltyje „Files“ pasirinkite Windows installer (64-bit).
   3. Paleidę diegimo programą, pažymėkite varnelę Add python.exe to PATH.
   4. Paspauskite Install Now ir palaukite, kol diegimas bus baigtas.
   5. Uždarykite ir iš naujo atidarykite Powershell, arba VS Code terminalą.
   6. Patikrinkite, ar Python įdiegtas:
   ```bash
   python --version
   ```
   Turėtų būti rodoma Python versija, pavyzdžiui:
   ```bash
   Python 3.12.10
   ```
   7. Grįžkite į projekto aplanką ir pakartokite:
   ```bash
   npm install
   ```

## Prisijungimas ir pradinė paskyra

Svetainėje nėra viešos registracijos – naujas paskyras kuria tik administratorius.

- Pradinis administratoriaus vardas: `admin`
- Pradinis slaptažodis: `admin`

Pirmą kartą prisijungus su pradiniu slaptažodžiu, sistema automatiškai nukreipia į paskyros puslapį (`/paskyra`) ir reikalauja pasirinkti naują, bent 8 simbolių slaptažodį.

## Kaip naudotis svetaine

### Prieigos teisių lygiai

1. **Skaitytojas**:
   - Prisijungia per `/prisijungimas` ir atsijungia per navigacijos mygtuką.
   - Gali peržiūrėti katalogą (`/katalogas`), ieškoti knygų pagal pavadinimą, autorių, žanrą ir leidimo metų intervalą.
   - Gali perjungti katalogo rodinį (**Kortelės** arba **Lentelė**) – pasirinkimas įsimenamas slapuke `katalogo_rodinys` (galioja 30 dienų).
   - Gali atidaryti išsamią knygos informaciją (`/knyga/:id`), matyti ar knyga prieinama, ar paskolinta.
   - Gali peržiūrėti bibliotekos statistiką (`/statistika`), ją atsispausdinti arba išsaugoti PDF/CSV formatu.
   - Gali pasikeisti savo vardą ir slaptažodį (`/paskyra`).
2. **Administratorius** (turi visas skaitytojo teises ir papildomai):
   - **Knygų valdymas** (`/admin/knygos`): pridėti naujas knygas (`/admin/knygos/nauja`), redaguoti jų informaciją (`/admin/knygos/:id/redaguoti`), ištrinti knygas bei pridėti/ištrinti autorius ir žanrus.
   - **Paskolinimo būsenos keitimas**: prie kiekvienos knygos kataloge, knygos kortelėje ir valdymo lentelėje gali pažymėti knygą kaip **Paskolintą** arba **Grąžintą**.
   - **Naudotojų valdymas** (`/admin/naudotojai`): kurti naujas skaitytojų ar administratorių paskyras ir jas šalinti (apsaugant nuo savo paties ar paskutinio administratoriaus ištrynimo).

## Testavimas

Automatizuoti testai parašyti naudojant įmontuotą `node:test` modulį (`tests/app.test.js`). Jie tikrina autentifikavimą, prieigos teises (`403`), CSRF apsaugą, knygų CRUD, paskolinimo būsenos keitimą, paskyrų kūrimą/trynimą, statistiką, CSV eksportą ir rodinio slapuką.

Paleidimo komanda:
```bash
npm test
```

## Žinomi apribojimai

- Paskolinimai šiuo metu veikia kaip administratoriaus valdomas knygos būsenos jungiklis [ON/OFF] (be atskiro skaitytojo rezervavimo ar terminų priminimų).
- Knygų, kurioms jau yra užregistruotų paskolinimų įrašų, ištrinti negalima dėl duomenų bazės nuorodų vientisumo (`FOREIGN KEY`).
- Vietinėje aplinkoje naudojama SQLite duomenų bazė ir HTTP sesijos slapukas be `secure` vėliavėlės (ji reikalinga tik HTTPS gamybinėje aplinkoje).

## Šaltiniai ir DI deklaracija

- Naudoti atvirojo kodo paketai iš npm: `express`, `ejs`, `better-sqlite3`, `express-session`, `bcrypt`.
- Rengiant projektą (kodo rašymui, administravimo maršrutų, statistikos, testų ir dokumentacijos struktūrizavimui ir README.md generavimui) buvo pasitelkta dirbtinio intelekto pagalba; visas kodas/tekstas peržiūrėtas, pritaikytas ir patikrintas komandos.
