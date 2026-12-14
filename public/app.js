async function signIn(provider) {
    const res = await fetch("/api/auth/sign-in/social", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({provider, callbackURL: "/"}),
    });
    const data = await res.json();
    window.location.href = data.url;
}

document.getElementById("google").onclick = () => signIn("google");
document.getElementById("github").onclick = () => signIn("github");