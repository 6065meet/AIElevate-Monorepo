const LOGIC_APP_URL = "<-deploy2dev-logic-app-url->";
const PR_LIST_URL = "<-deploy2dev-pr-list-url->";

const deployBtn = document.querySelector("button");
const spinner = document.createElement("div");
spinner.className = "spinner";
spinner.style.display = "none";
deployBtn.after(spinner);

// Populate dropdowns and fetch Teams user
document.addEventListener("DOMContentLoaded", async () => {
    const serviceDropdown = document.getElementById("service");

    // Load services
    try {
        const res = await fetch("services.json");
        if (!res.ok) throw new Error("services.json not found");
        const services = await res.json();

        serviceDropdown.innerHTML = '<option disabled selected value="">— Select a service —</option>';
        services.forEach(service => {
            const opt = document.createElement("option");
            opt.value = service;
            opt.textContent = service;
            serviceDropdown.appendChild(opt);
        });
    } catch (err) {
        console.error("Failed to load services.json:", err);
        serviceDropdown.innerHTML = '<option disabled selected value="">⚠ Failed to load services</option>';
    }

    // Load PRs
    loadPRs();

    // Enter to trigger deploy
    document.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            deploy();
        }
    });

    // Detect user in Teams
    if (window.microsoftTeams) {
        microsoftTeams.app.initialize().then(() => {
            microsoftTeams.app.getContext().then((context) => {
                const user = context.user?.userPrincipalName || "unknown";
                document.body.dataset.user = user;
            });
        });
    }
});

// Load PRs with 10-second timeout
async function loadPRs() {
    const prDropdown = document.getElementById("pr");

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);

        const res = await fetch(PR_LIST_URL, { signal: controller.signal });
        clearTimeout(timeout);

        if (!res.ok) throw new Error("PR list fetch failed");
        const prList = await res.json();

        prDropdown.innerHTML = '<option disabled selected value="">— Select a PR or main —</option>';
        prList.forEach(pr => {
            const opt = document.createElement("option");
            opt.value = pr;
            opt.textContent = pr;
            prDropdown.appendChild(opt);
        });
    } catch (err) {
        console.error("Failed to load PRs:", err);
        prDropdown.innerHTML = '<option disabled selected value="">⚠ Failed to load PRs</option>';
    }
}

async function deploy() {
    const service = document.getElementById("service").value;
    const prNumber = document.getElementById("pr").value;
    const statusDiv = document.getElementById("status");

    if (!service || !prNumber.trim()) {
        statusDiv.textContent = "⚠️ Please select a service and PR.";
        statusDiv.className = "status error";
        return;
    }

    deployBtn.disabled = true;
    spinner.style.display = "inline-block";
    statusDiv.textContent = "";

    const payload = {
        service: service,
        prNumber: prNumber.trim(),
        who: document.body.dataset.user || "unknown"
    };

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        const res = await fetch(LOGIC_APP_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            signal: controller.signal
        });

        clearTimeout(timeout);

        const statusCode = res.status;
        const responseText = await res.text();

        if (res.ok) {
            statusDiv.textContent = "✅ Deployment triggered successfully!";
            statusDiv.className = "status success";
        } else {
            statusDiv.textContent = `❌ Failed [${statusCode}]: ${responseText}`;
            statusDiv.className = "status error";
        }

    } catch (err) {
        console.error("Deployment failed:", err);

        let message = "❌ Something went wrong. Please try again later.";

        if (err.name === "AbortError") {
            message = "❌ Deployment timed out. Service might be unreachable.";
        } else if (err.name === "TypeError" && err.message.includes("fetch")) {
            message = "❌ Cannot reach deployment service. Check your connection or try again later.";
        }

        statusDiv.textContent = message;
        statusDiv.className = "status error";
    } finally {
        setTimeout(() => {
            statusDiv.textContent = "";
            document.getElementById("service").selectedIndex = 0;
            document.getElementById("pr").selectedIndex = 0;
        }, 3000);
        deployBtn.disabled = false;
        spinner.style.display = "none";
    }
}
