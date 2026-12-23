# Apartment furniture

A shared list of the furniture to buy for the apartment, grouped by room. Each item can hold several options (link, price, photo), one chosen option, how the cost is split, who bought it and who has paid them back. Totals at the top show each person's share, what they've paid and who owes whom. Rooms can be added, renamed and recolored from the page.

The page is plain HTML (`index.html`) served by GitHub Pages. The data lives in a Google Sheet (tabs `App items`, `App options`, `App people`, `App rooms`), reached through a small Google Apps Script web app (`backend/Code.gs`) that creates any missing tabs. The page asks for a house code before it shows or changes anything; the code lives in the sheet's `App settings` tab, never in this repo.

## Backend setup (once)

1. Open the Google Sheet, then **Extensions → Apps Script**.
2. Replace the contents of `Code.gs` with `backend/Code.gs` from this repo and save.
3. Pick `authorize` in the function menu and press **Run**. Allow the permissions it asks for: this sheet, Drive (for photos) and fetching product pages. This also creates the `App settings` tab.
4. In the sheet's `App settings` tab, type your house code in the value cell next to `house_code`.
5. Add each person to the `App people` tab (an `id` such as `sam` and a `name`).
6. **Deploy → New deployment**, type **Web app**, execute as **Me**, access **Anyone**. Copy the Web app URL.
7. Put that URL in `index.html` as the value of `API` near the top of the script.

The first time the page loads with an empty `App rooms` tab, it fills it from the rooms the items already use.

## Updating the backend

Replace all of `Code.gs` with the new version and save, then **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. The URL stays the same. To change the house code, just edit it in the `App settings` tab; no redeploy needed.

## Photos

- Paste a product link and the backend tries to fill in the photo, name and price from the page. Some stores block this.
- Otherwise choose a photo or paste a copied image. Uploads go to a Drive folder called *Apartment furniture photos*, viewable by anyone with the link.
