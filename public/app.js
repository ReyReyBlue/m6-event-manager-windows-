
async function signIn(provider) {
    try {
        const res = await fetch("/api/auth/sign-in/social", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ provider, callbackURL: "/" }),
        });

        const data = await res.json();

        if (!res.ok) {
            throw new Error(JSON.stringify(data));
        }

        if (!data.url) {
            throw new Error("Login URL is missing: " + JSON.stringify(data));
        }

        window.location.href = data.url;

    } catch (error) {
        console.error("Sign-in error:", error);
        alert("Sign-in failed: " + error.message);
    }
}

document.getElementById("google").onclick = () => signIn("google");
document.getElementById("github").onclick = () => signIn("github");

// Check current session
fetch("/api/auth/get-session")
    .then((res) => res.json())
    .then((data) => {
        document.getElementById("session").textContent =
            JSON.stringify(data, null, 2);
    })
    .catch((error) => {
        console.error("Session error:", error);
    });
