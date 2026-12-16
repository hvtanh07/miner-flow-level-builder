# Level data sheet

The level data for Miner Flow is kept in this Google Sheet:

https://docs.google.com/spreadsheets/d/1pt5CedPTNwWk6kuUXW-Ks_0mnfgxQMjzOBYGcoxYtCo/edit

When asked to write or update level data in the sheet:
- Use the "Level Data" tab. Row 1 holds the headers `Level | Level Config (JSON)`, and level N is on row N+1.
- Write each level's JSON in column B, in the same multi-line layout this tool exports (`serialize` in `src/format.js`), not on one line.
- A cell holds at most 50,000 characters.

# Level format

The format is v1, drafted by this tool (the game had no official format yet). Keys and their meaning are in README.md. If the game later fixes its own format, change `src/format.js` and the README together, and keep old levels readable.
