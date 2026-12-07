# Plan: Weigh-in days (offseason weight tracking)

Status: **built Dec 7, 2026; not pushed yet. Tested in demo mode only (RLS/grants checked on the real database, no real weights entered).**

## Decisions (don't re-ask)
- Menu item **Weigh-ins**. A weigh-in day has a name, a date and the teams weighed that day. Anyone from another team can be added to a single day.
- One number per player per day, **pounds, one decimal**. Blank = not weighed yet.
- The day screen lists the day's teams (oldest first) with a weight box per kid, showing the last weight and the change since.
- Progress tab: pick a team (or everyone), see the group's average over the offseason, and tap a player for their own chart. The player page also shows their weight chart.
- Weight is health-adjacent data about minors: coaches only, no sharing, no analytics. Include in the privacy policy once it exists.

## Steps
- [x] 1. Database: `weigh_in_days`, `weigh_ins`, RLS, narrow grants; `delete_player` also erases weigh-ins.
- [x] 2. Days list + setup form (name, date, teams).
- [x] 3. Day screen: enter weights, add players from other teams, settings, typed-name delete.
- [x] 4. Progress tab and player-page chart.
- [x] 5. Demo data, `rls_check.sql`, `backup.py`, README/CLAUDE.md, checks at 1024x768 and 768x1024.
