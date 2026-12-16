import type {TestHelpers} from "better-auth/plugins";
import {auth} from "../../src/auth/auth.js";
import type {AuthUser} from "../../src/auth/express.js";

export type Role = NonNullable<AuthUser["role"]>;

export async function loginAs(role: Role) {
    const ctx = await auth.$context;
    const test = (ctx as unknown as {test: TestHelpers}).test;

    const user = await test.saveUser(
        test.createUser({
            email: `${role}-${crypto.randomUUID()}@test.ee`,
            role,
        }),
    );
    const {headers} = await test.login({userId: user.id});

    return {user, cookie: headers.get("cookie")!};
}
