# Setup

About 15 minutes, on a computer. Everything is free and needs no card.

- **GitHub Pages** serves the web page.
- **Firebase** (Google) stores accounts, finished blocks and the log, and updates every open device.

Menu names in the Firebase console move around. If one isn't where this says, use the console's search box.

## 1. Create the Firebase project

Go to https://console.firebase.google.com, sign in with a Google account, and create a project. Turn off Gemini and Google Analytics if it offers them. Stay on the free Spark plan.

## 2. Create the database

Open **Databases & Storage > Realtime Database** and click **Create database**. Pick a location near you and choose **Locked mode**. Make sure it's *Realtime Database*, not *Firestore*.

## 3. Paste the rules

In Realtime Database, open the **Rules** tab. Replace everything with the contents of `database.rules.json` and click **Publish**.

## 4. Turn on username and password sign-in

Open **Authentication** and click **Get started**. Under **Sign-in method**, choose **Email/Password**, turn on the first switch only, and save.

Firebase calls it "email", but the site only ever asks for usernames. Nobody needs an email address.

## 5. Connect the site

1. Open **Project settings** (the gear), scroll to **Your apps** and click the web icon `</>`. Give it any name. Leave Firebase Hosting unticked.
2. Copy the lines *between* the braces of `const firebaseConfig = { ... };`.
3. Paste them between the braces in `config.js` and save.

There must be a `databaseURL` line. If it's missing, finish step 2 and copy again. These values are public by design. The rules protect your data.

## 6. Put it online

1. On https://github.com, create a new **public** repository, for example `blueprints`.
2. Click **uploading an existing file** and drag in every file from this folder (the files, not the folder). Commit.
3. Open **Settings > Pages**. Under **Branch** choose `main` and `/ (root)`, then **Save**.

After a minute or two your site is at `https://YOUR-USERNAME.github.io/blueprints/`.

## 7. Create your owner account right away

Open the site. The first visit asks you to create the owner account. **Do this immediately, before sharing the link**, because whoever does it first owns the site.

Then open **Accounts** and create a user for each person.

## 8. On each phone or tablet

Open the site in Safari, tap **Share > Add to Home Screen**, open it from there, and log in once.

## If you forget your own password

Nobody can reset the owner's password from the site, so write it down. If you lose it: in the Firebase console, open **Realtime Database > Data** and delete the `owner` entry. Open the site straight away and create a new owner account with a new username. Blueprints, progress and other accounts are kept. Then delete your old username under Accounts.

## Updating from an older copy of this site

Upload all the new files except `config.js`, delete any old files that aren't in this folder, publish the new rules (step 3) and do step 4 and step 7.
