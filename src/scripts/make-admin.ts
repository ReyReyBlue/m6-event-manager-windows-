import {db, pool} from "../db/index.js";
import {UserRepository} from "../user/user.repository.js";

const email = process.argv[2];

if (!email) {
    console.error("Kasutus: npm run make-admin -- sinu@email.ee");
    process.exit(1);
}

const repository = new UserRepository(db);
const user = await repository.findByEmail(email);

if (!user) {
    console.error(`Kasutajat ${email} ei leitud. Logi enne vähemalt korra sisse.`);
    process.exit(1);
}

await repository.updateRole(user.id, "admin");
console.log(`${email} on nüüd admin`);

await pool.end();
