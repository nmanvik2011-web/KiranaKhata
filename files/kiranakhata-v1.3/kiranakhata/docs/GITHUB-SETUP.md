# Publishing this project on GitHub

## 1. Create the repository
1. On github.com choose **New repository**. Name it `kiranakhata` (or anything you like) and make it **Public**.
2. Leave **Add a README**, **.gitignore** and **licence** unticked. This project already has them.

## 2. Put the files in it
**From a computer (easiest)**
1. Unzip the project and open the folder.
2. In the new repository choose **uploading an existing file**, select everything inside the folder (including the hidden `.github` and `.gitignore`), drag it in and commit.

**With git**
```bash
cd kiranakhata
git init
git add .
git commit -m "KiranaKhata 1.3"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/kiranakhata.git
git push -u origin main
```

**From a phone browser:** use **Add file → Create new file** and type a path such as `docs/DEPLOY.md` to make folders. Add the icon files with **Upload files**.

## 3. Fill in the placeholders
- `README.md`: the **Live demo** line near the top (see `docs/DEPLOY.md` to get a link).
- `SECURITY.md`: your contact email.
- `LICENSE`: the copyright name, if you want a different one. Delete the file if you prefer to keep all rights.

## 4. Set up the repository page
In **About** (the gear next to it):
- Description: *Voice-first udhaar ledger and stock tracker for Indian kirana shops. Hindi and English, works offline, installable.*
- Website: your live link
- Topics: `udhaar`, `kirana`, `ledger`, `pwa`, `hindi`, `voice`, `india`, `small-business`, `whatsapp`, `upi`, `javascript`

For a link preview, open **Settings → Social preview** and upload a PNG or JPG screenshot (1280 × 640 works best).

## 5. Turn on the safety features
- **Actions** run on their own. After your first push, check the **tests** workflow turns green.
- **Settings → Code security**: switch on **Private vulnerability reporting**, so `SECURITY.md` works.
- Never commit a real `.env` or API key. `.gitignore` already excludes `.env`.

## 6. Go live
Follow `docs/DEPLOY.md`. Then add the link to **About** and to the README.

## A note on Rack It Up 2026
This repository's code was written before the hack began, and the organisers' rules say all code for an entry must be written during the event. Publishing it on GitHub is fine, but do not submit it as your entry. Start a **new** repository after the hack begins (see the submission kit).
