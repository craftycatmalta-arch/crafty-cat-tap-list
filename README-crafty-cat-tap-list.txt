The Crafty Cat Tap List

Files:
- crafty-cat-tap-list.html is the display and editor app.
- crafty-cat-server.js keeps the TV and tablet in sync on the same local Wi-Fi.
- crafty-cat-beers.json contains the current tap list and is updated automatically by the editor.
- crafty-cat-banner.jpg is the Crafty Cat Pub banner used across the TV header.
- crafty-cat-logo-white.png is the current Crafty Cat logo used in the TV header.
- crafty-cat-logo-square.jpeg is an alternate square logo option.
- crafty-cat-logo.svg is a spare placeholder mark that can be reused later if needed.
- logos/ is where beer logo images can be placed.
- package.json lets a hosting service run the app with npm start.
- .env.example shows the PORT and STAFF_PIN settings.
- HOSTING-SETUP.txt explains the Android TV/tablet hosted setup.

Quick demo on one device:
Open crafty-cat-tap-list.html in a browser. Use TV for the bar display and Edit for staff changes.

Live bar setup:
1. Put these files on the small computer connected to the bar TV.
2. Open a terminal in this folder.
3. Run:
   node crafty-cat-server.js
4. On the TV, open:
   http://localhost:8080/display
5. On the tablet, open the same computer's local Wi-Fi address with /edit, for example:
   http://192.168.1.50:8080/edit

Notes:
- The TV updates automatically when staff change the beer list on the tablet.
- The first version uses the local network only. No cloud account is needed.
- The hosted version uses /display for the Android TV and /edit for the staff tablet.
- The staff editor is protected by a PIN when the app is served by crafty-cat-server.js.
- Prices, ABV, volumes, beer names, styles, and tap order are editable.
- Brands and optional beer logo paths are editable.
- To show a beer logo, save the image in the logos folder and enter a path like logos/guinness.png in the beer's Logo field.
- The current list has 9 beers. Use Add Beer in the editor when the 10th tap is ready.
- To replace the Crafty Cat header logo, replace crafty-cat-logo-white.png with your final logo using the same filename.
