# Piletirakenduse backend

![CI](https://github.com/ReyReyBlue/m6-event-manager-windows-/actions/workflows/ci.yml/badge.svg)

Ehitan selle rakenduse koolitöö raames. Rakendus on loodud Node.js ja Express raamistikus ning selle eesmärk on pakkuda kasutajatele võimalust hallata erinevaid sündmusi, sealhulgas registreeruda, vaadata sündmuste ajakava ja saada teavitusi.

Issued tehakse järjekorras ja iga hilisem sõltub varasematest.

**Alusta siit: [ALUSTA.md](ALUSTA.md)**

> [!IMPORTANT]
> Pane tähele, mida meil selle projekti jaoks vaja läheb ning valmista oma arenduskeskkond vastavalt sellele. Nimekirjas on Docker, NodeJS versioonid ja palju muud.

**Käsud**

#1: node -v

#2: npm init -y

#3: npm install express

#4: npm install -D typescript tsx @types/node @types/express

#5: npm run typecheck

#6: npm run server

#7: npm install -D prettier oxlint

#8: npx oxlint --init

#9: npm run format

#10: npm run lint

#11: npm run format:check

#12: docker --version

#13: docker compose version

#14: docker compose up -d

#15: npm install zod

#16: npm install drizzle-orm pg

#17: npm install -D drizzle-kit @types/pg

#18: npm run auth:generate

#19: npm run db:generate -- --name=create_auth_tables

#20: npm run db:migrate

    // kui auth.ts seadistus muutub, korda auth:generate → db:generate → db:migrate

#21: npm run db:studio

#22: npm run seed -- [email]

Kui lisad käsule e-posti aadressi (`npm run seed -- [email]`), muudetakse vastava olemasoleva kasutaja roll administraatoriks.

#23: npm run make-admin -- sinu@gmail.com

#24: npm test

#25: npm run test:watch //Testide automaatseks käivitamiseks arendamise ajal

    **Hoiatus:** `npm run seed` kustutab kõik olemasolevad üritused andmebaasist ning loob näidisüritused uuesti. Kasuta seda ainult arenduskeskkonnas.

#26: npm run test:coverage //Testide käivitamiseks koos koodikatvuse raportiga

#27: npm run format:check

#28: stripe listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed --forward-to localhost:3000/api/payments/webhook

---

## Läbimängimine

Seeder loob näidisandmed, mille abil saab rakenduse funktsionaalsust testida erinevate kasutajarollidega.

Käivita seeder:

```bash
npm run seed
```

Administraatori rolli määramiseks kasuta enda olemasoleva kasutaja e-posti aadressi:

```bash
npm run seed -- sinu@gmail.com
```

Seeder väljastab pärast edukat käivitamist kasutajarollide kokkuvõtte.

### Teststsenaariumid rollide kaupa

| Roll          | Testimine                                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Guest**     | Vaata avalikku ürituste nimekirja. Rokiõhtu VIP-piletid on välja müüdud (0 saadaval). Tehnoloogiakonverentsi piletimüük ei ole veel alanud.             |
| **Attendee**  | Osta Jazzi õhtule pilet testkaardiga. Vaata enda pileteid ja QR-koodi. Tühista enda Rokiõhtu pilet ning kontrolli, et tühistatud piletil QR-koodi pole. |
| **Organizer** | Avalda Suvefestival, muuda piletitüüpe, lisa turvatöötaja ning tühista üritus. Kontrolli, et taustatöötaja töötleb piletite tagasimaksed.               |
| **Security**  | Ava Elektroonilise muusika öö ning skänni kehtiv pilet. Proovi sama piletit uuesti skännida ja kontrolli, et süsteem lükkab selle tagasi.               |
| **Admin**     | Muuda kasutajate rolle ning vaata kõiki üritusi.                                                                                                        |

### Seederi loodud eristsenaariumid

- Rokiõhtu VIP-piletid on välja müüdud (10/10).
- Rokiõhtul on ostja poolt tühistatud ja tagastatud pilet.
- Tühistatud kontserdil on kaks tagastatud piletit.
- Jazzi õhtul on makse ootel ja aegunud tellimus.
- Elektroonilise muusika ööl on üks juba kasutatud ja üks aktiivne pilet.
- Ooperigala on toimunud ning sellel on müüdud pileteid.

### Testkasutajad

| Roll      | E-post                                                |
| --------- | ----------------------------------------------------- |
| Organizer | `organizer-a@seed.test`                               |
| Organizer | `organizer-b@seed.test`                               |
| Security  | `security@seed.test`                                  |
| Attendee  | `attendee-a@seed.test`                                |
| Attendee  | `attendee-b@seed.test`                                |
| Admin     | Päris kasutaja e-post, mis anti seederile argumendina |

Seederi loodud kasutajad ei saa automaatselt sisse logida. Administraatorina saab kasutada enda olemasolevat autentitud kontot.

**NB!** `npm run seed` kustutab olemasolevad üritused ja loob näidisandmed uuesti. Kasuta ainult arenduskeskkonnas. Seeder kontrollib ka piletitüüpide müüginumbrite (`sold`) vastavust aktiivsete, ootel ja kasutatud piletite arvule ning peatub vea korral.

### Jõudlustestimise seeder

Suure andmemahu ja API paginatsiooni testimiseks on eraldi seeder `seed:events`.

Vaikimisi luuakse 10 000 üritust:

```bash
npm run seed:events
```

Ürituste arvu saab määrata argumendiga:

```bash
npm run seed:events -- 50000
```

Seeder:

- kasutab deterministlikku juhuarvude generaatorit (`mulberry32(42)`);
- lisab üritused andmebaasi 1000 kaupa;
- loob erineva staatusega üritusi ning nendega seotud piletitüüpe;
- kustutab korduskäivitamisel ainult enda loodud `seed-organizer-*@seed.test` kasutajad ja nende üritused;
- ei kustuta tavaseederi (`npm run seed`) loodud kasutajaid ega nende andmeid.

**NB!** `npm run seed:events` on mõeldud jõudlustestimiseks, mitte tavaliseks rakenduse läbimängimiseks. `npm run seed` kustutab kõik üritused, sealhulgas jõudlustestimise käigus loodud üritused.

## API dokumentatsioon

API dokumentatsioon on loodud OpenAPI 3.1 spetsifikatsiooni ja Scalar abil.

Käivita server käsuga `npm run server` ning ava seejärel:

- **Interaktiivne API dokumentatsioon (Scalar):** http://localhost:3000/api/docs
- **OpenAPI 3.1 JSON-spetsifikatsioon:** http://localhost:3000/api/openapi.json

Dokumentatsioon sisaldab API endpoint'e, päringute parameetreid, autentimise nõudeid ja vastuste skeeme.

Vastuste skeemid on määratletud Zod abil ning neid kasutatakse OpenAPI spetsifikatsiooni genereerimiseks ja API lepingu testimiseks.

## Taustatöötaja

Piletite tühistamise ja Stripe'i tagasimaksete töötlemiseks peab töötama eraldi taustatöötaja.

Käivita eraldi terminalis:

````bash
npm run worker

## Automaattestid

Testide käivitamiseks on vaja eraldi PostgreSQL-i testandmebaasi. See töötab pordil `5433` ning kasutab andmebaasi `app_test`. Testid ei kasuta arendusandmebaasi.

**Testandmebaasi käivitamine:**

```bash
docker compose up -d postgres-test
````

**Kõigi testide käivitamine:**

```bash
npm test
```

**Testide automaatne käivitamine arendamise ajal:**

```bash
npm run test:watch
```

Testid kasutavad `.env.test` konfiguratsioonifaili. Uue keskkonnamuutuja lisamisel `src/config/env.ts` faili tuleb see lisada ka `.env.test` faili.

---

**Seadistus**

DATABASE_USER=
DATABASE_PASSWORD=
DATABASE_NAME=
PORT=
NODE_ENV=
DATABASE_URL=

---

Kood on kaustades domeeni kaupa, mitte kihi kaupa. Kõik ürituse failid on koos, mitte "kõik controllerid ühes kaustas":

![alt text](images/image.png)

![alt text](images/image-1.png)

![alt text](images/image-2.png)

![alt text](images/image-4.png)

![alt text](images/image-3.png)

## Production deploy ja PM2

Rakenduse production-käivitamiseks kasutatakse PM2 protsessihaldurit. Server ja taustatöötaja töötavad eraldi protsessidena.

### Eeltingimused

- Node.js 22 või uuem.
- PostgreSQL 16 või ühilduv PostgreSQL-i server.
- Production-andmebaas ja selle ühenduse andmed.
- PM2 globaalselt paigaldatud.
- Production-keskkonna `.env` fail.

### Paigaldamine ja käivitamine

Klooni projekt ja ava projekti juurkaustas terminal.

Paigalda sõltuvused:

```bash
npm ci
```

Loo production-keskkonna `.env` fail, kasutades `.env.example` faili muutujate nimekirjana. Täida kõik kohustuslikud väärtused production-keskkonna andmetega.

Kompileeri TypeScript:

```bash
npm run build
```

Rakenda andmebaasi migratsioonid:

```bash
npm run db:migrate
```

Paigalda PM2, kui see pole veel paigaldatud:

```bash
npm install -g pm2
```

Käivita server ja taustatöötaja:

```bash
pm2 start ecosystem.config.cjs
```

Kontrolli protsesside olekut:

```bash
pm2 status
```

Vaata logisid:

```bash
pm2 logs
```

### Uuendamine

Kui rakenduse koodi uuendatakse, kasuta järgmisi käske:

```bash
git pull
npm ci
npm run build
npm run db:migrate
pm2 startOrReload ecosystem.config.cjs
```

Migratsioonid tuleb rakendada enne rakenduse protsesside taaskäivitamist.

### Production-keskkonna muutujad

Production `.env` fail peab sisaldama järgmisi muutujaid:

| Muutuja                 | Kirjeldus                                                         |
| ----------------------- | ----------------------------------------------------------------- |
| `NODE_ENV`              | `production`                                                      |
| `LOG_LEVEL`             | Logimise detailsus                                                |
| `PORT`                  | Serveri port                                                      |
| `DATABASE_USER`         | PostgreSQL kasutaja (vajalik Docker Compose'i kasutamisel)        |
| `DATABASE_PASSWORD`     | PostgreSQL parool (vajalik Docker Compose'i kasutamisel)          |
| `DATABASE_NAME`         | PostgreSQL andmebaasi nimi (vajalik Docker Compose'i kasutamisel) |
| `DATABASE_URL`          | Production PostgreSQL ühendusstring                               |
| `BETTER_AUTH_SECRET`    | Autentimise salajane võti                                         |
| `BETTER_AUTH_URL`       | Production autentimise URL                                        |
| `GOOGLE_CLIENT_ID`      | Google OAuth kliendi ID                                           |
| `GOOGLE_CLIENT_SECRET`  | Google OAuth saladus                                              |
| `GITHUB_CLIENT_ID`      | GitHub OAuth kliendi ID                                           |
| `GITHUB_CLIENT_SECRET`  | GitHub OAuth saladus                                              |
| `FRONTEND_URL`          | Frontendi production URL                                          |
| `STRIPE_SECRET_KEY`     | Stripe'i production API võti                                      |
| `STRIPE_WEBHOOK_SECRET` | Stripe'i production webhook'i saladus                             |

Google ja GitHub OAuth seadistuses peavad callback URL-id vastama production-domeenile. Stripe'i webhook tuleb seadistada Stripe Dashboardis production URL-ile. Arenduskeskkonna `stripe listen` käsku productionis ei kasutata.

**Turvalisus:** `.env` fail sisaldab saladusi ning seda ei tohi GitHubi üles laadida. Kasuta production-keskkonnas eraldi tugevaid saladusi ja API võtmeid.

## Turvalisus ja sõltuvuste audit

Projekti sõltuvusi kontrollitakse käsuga `npm audit`.

Viimase auditi tulemus:

- 4 mõõduka raskusastmega haavatavust (moderate).
- Audit tõi välja haavatavuse paketis `esbuild@0.18.20` (GHSA-67mh-4wv8-2f99).
- Haavatavus on seotud arendusserveri päringute käsitlemisega.
- Probleem jõuab projekti sõltuvusahelasse Drizzle Kit'i kaudu: `drizzle-kit` → `@esbuild-kit/esm-loader` → `@esbuild-kit/core-utils` → `esbuild`.

NPM-i pakutud automaatne parandus nõuab käsku `npm audit fix --force`, mis võib paigaldada Drizzle Kit'i vanema, potentsiaalselt mitteühilduva versiooni. Seetõttu ei kasutatud jõuga parandamist.

Sõltuvuste uuendamisel tuleb kontrollida, kas Drizzle Kit'i sõltuvusahelas kasutatav haavatav pakett on asendatud uuema versiooniga. Pärast uuendamist tuleb uuesti käivitada audit, build ja testid.

**Märkus:** audit leidis neli mõõdukat haavatavust. Neid ei loeta parandatuks ning sõltuvuste audit tuleb enne tootmiskeskkonda paigaldamist uuesti üle vaadata.
