# DRDC Warehouse

Inventory app for the Delaware Regional Dream Center warehouse: receive, move and take out stock, find it on the racks, track Boxes of Hope and print reports.

Open or install it: https://stox66.github.io/drdc-warehouse/

- `index.html` is the whole app. `vendor/` holds the barcode reader and PDF maker. `sw.js` and `manifest.webmanifest` make it installable.
- Inventory is not in this repository. It lives in the "DRDC Warehouse App Data" Google Sheet, reached through the "DRDC Warehouse Inventory" Apps Script project. A PIN is needed to open it.
- `server/Api.gs` is a copy of the connection code in that Apps Script project (without the starting catalog). After changing it there: Deploy, Manage deployments, edit "DRDC Warehouse app API", New version, Deploy.
- The PIN is `APP_PIN` in the Apps Script project's Script Properties.
