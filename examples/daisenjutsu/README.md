# Daisenjutsu pilot

This example keeps Gameplay Lab generic while launching Daisenjutsu's real
Maneuver Basics fixture at seed `1947`. Start Daisenjutsu on port `4173`, then
run `npm run dev:daisenjutsu` here and open port `4174`.

Compare both named variants as a pair, alternate their order over three paired
comparisons, and save an immutable run after every variant. Promotion requires
matching verified replay telemetry and checkpoint results for all six runs, no
critical regression, and the `workflow` check in at least two of the three
pairs. Export the ledger after each pair; the game repository remains the
authority for its full promotion gate.
