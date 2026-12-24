# Deployment guide

| Part | Service | Free plan limits (checked 24 December 2026) |
|---|---|---|
| Database | [Neon](https://neon.com/pricing) | 1 GB storage, no expiry date, sleeps after 5 minutes idle |
| Backend | [Render](https://render.com/docs/free) | 750 hours a month, sleeps after 15 minutes idle, about one minute to wake |
| Frontend | [Vercel](https://vercel.com/docs/frameworks/frontend/vite) | Personal, non-commercial projects |

Neon is used instead of Render's own free database because that one expires after 30 days, and the assignment asks you to keep the app available during evaluation.

Do the steps in this order. Never paste keys or passwords into code, chat or GitHub. Type them only into the settings pages below.

## 1. GitHub

1. Create an empty **private** repository named `aptivora` at https://github.com/new. Do not add a README.
2. In the project folder, run these commands with your own username:

```
git remote add origin https://github.com/YOUR-USERNAME/aptivora.git
git push -u origin main
```

## 2. Neon database

1. Sign up at https://neon.com and create a project named `aptivora`. Choose the Singapore region.
2. Click **Connect** and copy the connection string. It starts with `postgresql://`. Keep `?sslmode=require` at the end.

## 3. Gemini key

1. Open https://aistudio.google.com/apikey and create a key.
2. Free access differs between accounts and has daily limits. Without a working key, the site shows labelled demo questions. The assignment requires AI to work without the evaluator's key, so a key here matters.

## 4. Render backend

1. Sign up at https://render.com with GitHub and allow access to the `aptivora` repository.
2. Choose **New**, then **Blueprint**, and select the repository. Render reads `render.yaml`.
3. Fill in the values it asks for:
   - `DATABASE_URL`: the Neon connection string
   - `GEMINI_API_KEY`: the Gemini key
   - `CORS_ORIGINS`: enter `http://localhost:5173` for now
4. Wait for the deploy, then open `https://YOUR-API.onrender.com/api/health`. It should show `"status":"ok"` and `"ai_mode":"gemini"`.

The first start creates the tables and adds the demo data.

## 5. Vercel frontend

1. Sign up at https://vercel.com with GitHub, choose **Add New**, then **Project**, and import the repository.
2. Set **Root Directory** to `frontend`.
3. Add the environment variable `VITE_API_URL` with the value `https://YOUR-API.onrender.com/api`.
4. Deploy, and copy the site address.

## 6. Connect the two

In Render, open the service, then **Environment**. Change `CORS_ORIGINS` to your exact Vercel address, such as `https://aptivora.vercel.app`, with no slash at the end. Save and let it redeploy.

## 7. Check the live site

- [ ] `/api/health` shows `ok` and `gemini`
- [ ] Log in as admin, instructor and student
- [ ] Generate two questions. The notice should name a Gemini model
- [ ] Take "Loops Practice Quiz" as `rohan@aptivora.demo` and refresh during the exam
- [ ] Open the site on a phone
- [ ] Open a page such as `/login` directly from the address bar
- [ ] Put the links and your name in `README.md`
- [ ] Search the repository for keys, then make it public
- [ ] Open the repository, site and video in a private browser window

## If something goes wrong

| Problem | Likely reason |
|---|---|
| "Could not reach the server" on the live site | `CORS_ORIGINS` does not match the Vercel address exactly, or `VITE_API_URL` is missing `/api`. Redeploy Vercel after changing it |
| The first visit is slow | The free backend was asleep. Open the site a few minutes before a demo |
| Render stops with a `JWT_SECRET` message | The value is missing or shorter than 32 characters |
| Demo questions appear, or "Live AI is not available" | Read the notice on the page. It gives the reason |

To reset the demo data on the live site, put the Neon connection string in `backend/.env` on your computer, run `python -m app.database.seed --reset`, then change the file back. This deletes everything in that database.
