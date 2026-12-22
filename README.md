# Apartment furniture

A shared list of the furniture to buy for the apartment, grouped by room. Each item can hold several options (link, price, photo), one chosen option, who pays and who has paid. Totals at the top show what each person owes and has paid so far.

The page is plain HTML (`index.html`) served by GitHub Pages. The data lives in a Google Sheet (tabs `App items`, `App options`, `App people`), reached through a small Google Apps Script web app (`backend/Code.gs`). The page asks for a house code before it shows or changes anything.

## Backend setup (once)

1. Open the Google Sheet, then **Extensions → Apps Script**.
2. Replace the contents of `Code.gs` with `backend/Code.gs` from this repo.
3. Change `HOUSE_CODE` to a code of your own and save. Don't commit the real code here.
4. Pick `authorize` in the function menu and press **Run**. Allow the permissions it asks for: this sheet, Drive (for photos) and fetching product pages.
5. **Deploy → New deployment**, type **Web app**, execute as **Me**, access **Anyone**. Copy the Web app URL.
6. Put that URL in `index.html` as the value of `API` near the top of the script.

To change the house code later: edit it in the Apps Script editor, then **Deploy → Manage deployments → Edit → Version: New version → Deploy**.

## Photos

- Paste a product link and the backend tries to fill in the photo, name and price from the page. Some stores block this.
- Otherwise choose a photo or paste a copied image. Uploads go to a Drive folder called *Apartment furniture photos*, viewable by anyone with the link.
