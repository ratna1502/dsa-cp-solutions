# Setup Guide (`ratna1502`)

Your sync repository is pre-configured in [`config.json`](config.json) with:

- **GitHub:** `ratna1502`
- **LeetCode:** `Quantumluna`
- **Codeforces:** `Quantumluna`
- **AtCoder:** `Quantumluna`
- **CodeChef:** `savvy_craft_77`
- **GeeksforGeeks:** `2026dsx4sf`

---

## 1. Push This Repository to GitHub

1. Create a new empty repository on GitHub named **`dsa-cp-solutions`** under **`ratna1502`** (do not initialize it with a README/license on GitHub since this folder already has them).
2. From inside this project directory, push to GitHub:

```powershell
git branch -M main
git remote add origin https://github.com/ratna1502/dsa-cp-solutions.git
git push -u origin main
```

3. Run an initial sync right away:
   - Locally: `python scripts/sync.py` (then `git add . && git commit -m "Initial sync" && git push`)
   - Or on GitHub: open **Actions → Sync CP & DSA Progress → Run workflow**.

---

## 2. Optional: Enable Full Source Code Download via GitHub Secrets

Public APIs provide solved counts, problem links, ratings, and submission metadata with **zero secrets**.  
To also download your private/authenticated source code files into `solutions/`:

Go to **GitHub Repo → Settings → Secrets and variables → Actions → New repository secret** and add any of:

| Secret Name | Platform | Where to Find It (Browser DevTools → Application → Cookies) |
| :--- | :--- | :--- |
| `LEETCODE_SESSION` | LeetCode | Cookie `LEETCODE_SESSION` on `leetcode.com` |
| `LEETCODE_CSRF_TOKEN` | LeetCode | Cookie `csrftoken` on `leetcode.com` |
| `ATCODER_REVEL_SESSION` | AtCoder | Cookie `REVEL_SESSION` on `atcoder.jp` |
| `CODEFORCES_COOKIE` | Codeforces | Full cookie header string if needed when submissions aren't publicly readable |

---

## 3. Recommended Companion for CodeChef, GeeksforGeeks & Instant Pushes

CodeChef and GeeksforGeeks do not offer an official public API for downloading submission source code, and LeetCode cookies expire periodically. To get **instant source-code commits** every time you hit **Accepted** in your browser:

- Install a multi-platform browser extension such as **CodeSync** (or **Code → GitHub Sync**) or **LeetSync** (for LeetCode) from the Chrome/Edge Web Store.
- Authorize it with your GitHub account **`ratna1502`** and point it to this **`dsa-cp-solutions`** repository.
- Both the browser extension (for instant code commits) and the GitHub Action (for unified stats & problem indexing across all 5 platforms) work cleanly together in the same repo.
