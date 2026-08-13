# Microsoft Teams App – Deploy2Dev

This folder contains the required files to sideload the **Deploy2Dev** app into Microsoft Teams.

## 📦 Files

| File         | Purpose                                                  |
|--------------|----------------------------------------------------------|
| `manifest.json` | App manifest definition (Teams schema, tab URL, etc.)   |
| `color.png`      | App icon (128×128), used in sidebar and tab header     |
| `outline.png`    | App icon (32×32), used in Teams dark/light UI overlays |

All three files are required for packaging.

---

## 📄 How to Package the App

To create a `.zip` package suitable for sideloading into Teams:

1. Ensure the following files are present **in the same folder**:
   - `manifest.json`
   - `color.png` (128x128)
   - `outline.png` (32x32)

2. From that folder, run:

   ```bash
   zip deploy2dev.zip manifest.json color.png outline.png
   ```

   ✅ The `.zip` must **not** contain any subfolders.

---

## 🚀 How to Sideload in Microsoft Teams

> These steps apply to internal (non-App Store) usage, e.g. for development or corporate environments.

1. Open **Microsoft Teams**
2. In the **left-hand navigation**, go to **Apps**
3. Click **... (More options)** → **Upload a custom app**
4. Select **“Upload for me or my teams”**
5. Choose the `deploy2dev.zip` file
6. After uploading, the app will appear in the sidebar under “Personal apps”

---

## 🔗 Tab Web App URL

This app opens a personal tab pointing to:

```
https://deploy2dev.z20.web.core.windows.net/
```

Make sure this URL is available over HTTPS and added to the `validDomains` list in `manifest.json`.

---

## ℹ️ Support Info (used in manifest)

For internal Teams usage, privacy and terms URLs point to your [Confluence documentation page](https://ailevate.atlassian.net/wiki/spaces/eng/pages/204701698/Deploy+2+Dev+Environment).

---

## 🛠️ Notes

- This app is intended for internal use and is not published to the Teams App Store.
- The manifest must use a unique `id` (a UUID) and consistent `packageName`.
- App must be hosted on HTTPS.

---

## ✅ Example Usage

Once sideloaded, developers can open the Deploy2Dev tab and deploy their services to the development Kubernetes cluster with a few clicks.

---
