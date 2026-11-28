# Putting the site live on GitHub Pages (replacing what is there now)

## One-time: let GitHub build the site from this project
1. Open the repository on GitHub -> **Settings -> Pages**.
2. Under **Build and deployment -> Source**, choose **GitHub Actions** (not "Deploy from a branch").
   The file `.github/workflows/deploy.yml` already builds and publishes the site.

## Replace the old content with this project
On your computer, in the folder of the repository:
1. Delete every file and folder EXCEPT the hidden `.git` folder.
2. Unzip this project into that folder (so `package.json`, `src/`, `.github/` are at the top).
3. Then:
   ```
   git add -A
   git commit -m "New version: dashboard, collection cash, offline app"
   git push origin main
   ```
4. Open the **Actions** tab on GitHub: the "Deploy" run should turn green after about a minute
   (it runs lint, then build, then publishes). Your address is shown at Settings -> Pages.

If the run is red, open it and send the red lines to the assistant.

## First check on the live site
- Open the address on a phone, wait a few seconds, then switch on airplane mode and reopen:
  the app should still open (offline works after one online visit).
- Old data from the previous version stays in the same browser (same address).
  Take a backup first: Settings -> Backup.

## A short, easy link
The site address is `https://<your-github-name>.github.io/<repository-name>/`. To make it shorter:
1. **Rename the repository** (Settings -> General -> Repository name) to something short, e.g. `nargis`.
   The address becomes `https://<your-github-name>.github.io/nargis/`. No code change is needed.
   Saved data stays (the browser keeps it per `<your-github-name>.github.io`).
2. **Share a shortener link** (bit.ly, tinyurl.com, etc.) that points to that address.
   This changes nothing in the app and can be re-pointed later.
3. **Own domain** (e.g. `nargismess.com`, about 10-15 USD per year): Settings -> Pages -> Custom domain.
   The shortest and most professional, but it costs money.
