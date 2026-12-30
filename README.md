# The Gulnaar spin wheel

## Put it online (same as the Christmas site)
1. Upload everything here to a new GitHub repository (index.html and the api folder at the top level).
2. In Vercel: Add New > Project > Import. Under Environment Variables add `OWNER_KEY` with a passcode. Deploy.
3. In Storage, connect an Upstash Redis database to this project. The one from the Christmas site can be shared; the records don't mix.
4. Deployments > ... > Redeploy.

- Customers: `your-site.vercel.app`
- Results: `your-site.vercel.app/results.html` (asks for the passcode)

## Change the prizes or odds
Edit `SLICES` (and the end date) in `wheel.js`. Every slice has the same chance, so more slices means more likely. Change it before launch: saved tickets keep the prize they won.

## After testing
Delete your test spins on the results page, and that username can spin again.
