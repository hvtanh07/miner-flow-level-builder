# Level data sheet

The level data for Miner Flow is kept in this Google Sheet:

https://docs.google.com/spreadsheets/d/1pt5CedPTNwWk6kuUXW-Ks_0mnfgxQMjzOBYGcoxYtCo/edit

When asked to write or update level data in the sheet:
- Use the "Level Data" tab. Row 1 holds the headers `Level | Level Config (JSON)`, and level N is on row N+1.
- Write each level's JSON in column B, in the same multi-line layout this tool exports (`serialize` in `src/format.js`), not on one line.
- A cell holds at most 50,000 characters.

# Level format

The format is the game's standard format (team sample files in `tests/samples/`, 2026-12-21). Keys are in README.md. Colors are the GDD's whole list, 11 (PALETTE in `src/format.js`); the number is the place in the GDD list from 0. Old v1 files still import.
