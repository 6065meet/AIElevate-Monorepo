📌 **Purpose:**  
This package provides a **generic OAuth2 Client Credentials authentication utility** for services in the **Ailevate monorepo**.  
It subclasses `httpx.Auth` to automatically handle token acquisition, caching, and auto-refreshing for machine-to-machine integrations.

---

## **📌 Features**
✔ **Framework Agnostic** – Works out of the box with any asynchronous Python code using `httpx`.  
✔ **Proactive Token Refresh** – Requests a new token a configurable number of seconds (`skew`) before the current one expires.  
✔ **Thread-safe Refresh Locking** – Uses `asyncio.Lock()` to prevent concurrent requests from triggering multiple simultaneous token endpoint calls.  
✔ **Reactive Retry** – Automatically forces a token refresh and retries the request if the resource server returns a `401 Unauthorized`.  
✔ **Scope Verification** – Includes a built-in utility (`check_scopes`) to verify RFC 8693 token scopes in your route handlers.  

---

## **🚀 Installation**
Since this package is part of the **Ailevate monorepo**, install it as an **editable dependency**:

```sh
poetry add ../library-python-common/library_ai_auth --develop
```
Or manually add it to your `pyproject.toml`:
```toml
[tool.poetry.dependencies]
library-ai-auth = { path = "../library-python-common/library_ai_auth", develop = true }
```

Run:
```sh
poetry install
```

---

## **📌 Usage**
### **1️⃣ Authenticate Outbound Requests**
In any microservice (e.g., `service-ai-connection-manager`), attach the auth handler to an `httpx.AsyncClient`:

```python
import httpx
from library_ai_auth import OAuthClientCredentialsAuth

auth = OAuthClientCredentialsAuth(
    token_url="https://idp.example.com/oauth/token",
    client_id="your-client-id",
    client_secret="your-client-secret",
    scope="read write",
    skew=30 # (Optional) fetch a new token 30 seconds before expiration
)

async with httpx.AsyncClient(auth=auth) as client:
    # The client will automatically fetch a token and append it
    response = await client.get("https://api.example.com/resource")
```

### **2️⃣ Verify Scopes on Inbound Tokens**
Easily verify decoded JWT scopes in your FastAPI routes:

```python
from library_ai_auth import check_scopes

decoded_token = {"scope": "read write admin"}

# Returns True
check_scopes(decoded_token, ["read", "admin"])

# Raises ValueError: "Missing required scopes: offline_access"
check_scopes(decoded_token, ["read", "offline_access"])
```

---

## **🧪 Development & Testing**
```bash
# Install dependencies
poetry install

# Run tests with coverage
poetry run pytest
```

---

## **📌 Contributing**
1. Clone the **Ailevate monorepo**:
   ```sh
   git clone https://github.com/ailevate/platform.git
   cd platform/library-python-common/library_ai_auth
   ```
2. Create a new feature branch:
   ```sh
   git checkout -b feature/auth-enhancement
   ```
3. Make changes and test:
   ```sh
   poetry run pytest
   ```
4. Submit a PR to `main`.

---

## **📌 License**
This package is proprietary and part of **Ailevate's internal infrastructure**. 
