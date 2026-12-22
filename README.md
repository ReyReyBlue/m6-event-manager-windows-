# Piletirakenduse backend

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
