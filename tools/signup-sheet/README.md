# Event sign-ups → a Google Sheet

The site is static, so a small script inside a Google Sheet receives the sign-ups and adds each as a row. It runs as the Google account that sets it up; the sheet itself stays private to that account.

## Set up (once, about five minutes)

1. In the Google Drive that should hold the list, make a new **Google Sheet** and name it, e.g. *Turning Point sign-ups*.
2. In the sheet: **Extensions → Apps Script**. Delete what is there, paste in all of `Code.gs`, and save.
3. Choose **setup** in the function menu and press **Run**. Allow it when Google asks. (For a script of your own, Google may say it is unverified: Advanced → Go to the project.) A tab called **Sign-ups** appears in the sheet.
4. **Deploy → New deployment → Web app**. Set *Execute as*: **Me**, and *Who has access*: **Anyone**. Press Deploy and copy the **Web app URL**; it ends in `/exec`.
5. Open that URL in a private window. It should say *Turning Point sign-up is running.* If it asks you to sign in, access is not set to Anyone (some organisation accounts don't allow it; use another account).
6. In the content editor (`admin/index.html`): **Title, intro & links → Event sign-up**, paste the URL, save. By hand: `"signupUrl"` in `js/content.js`. The form appears on every upcoming event with sign-up ticked.
7. Sign up once on the site, check that the row arrives, and delete it.

**An Excel file:** File → Download → Microsoft Excel (.xlsx), at any time.

**Changing the script later:** Deploy → Manage deployments → Edit → New version. The URL stays the same.
