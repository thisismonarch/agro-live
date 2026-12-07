# Agrofix web terminal (demo)

A single-file web app: `index.html`.

## Run it

Open `index.html` in a browser, or serve the folder with any static server:

    python3 -m http.server 8000

Then visit http://localhost:8000

## Notes

- This is a demo build. Prices, merchants, positions and weather are sample data built into the file.
- Accounts, tickets, requests and suggestions are saved in the browser's local storage only. Nothing is sent to a server.
- Plan access (Free, Overview (Pro), Traders, Enterprise) is switched in the demo. Production must set the plan on the server.
- Chart.js loads from a CDN, so charts need an internet connection.

## Not included

- The Next.js marketing site (see the separate site project).
- The mobile app.
