<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

- Public match events are presented through the shared lineup view; keep event entry in league admin independent so display changes do not alter editing workflows.
- Live matches and completed live-tracked matches (full_time marker) expose a read-only timeline from stored event minutes; never infer times for untimed events. Live cards/penalties are recorded in AdminLiveMatch with the auto live minute.
- Derive individual totals from completed matches through a shared statistics helper, excluding replacement events and own goals from scoring; profiles and leaderboards share the same values to prevent discrepancies.
- Store market value as nullable admin-entered display text so currency and units are not invented; unknown profile details display as not set.
- Use the shared PlayerDetails display for both full profiles and player sheets; keep editable profile fields in AdminPlayerDetails so basic and expanded views stay consistent.
- Preserve existing team slugs when rebranding; update shared names and crest mappings so historical fixtures, squads and links remain connected.
- Parse market-value display text through a shared numeric helper for ranking without rewriting stored text or inventing currency conversions.
- Public player names navigate directly to the full player stats route so Stats, squads, transfers and lineups share the same click behavior.
- Team form and team results share completed-match sorting and outcome helpers, including selected-season league and knockout games, to keep the displayed form consistent with results.
- Full standings tables share TableForm badges derived from selected-season match records so league and team table forms stay consistent.
- Record transfer deals through an admin-authorized, security-invoker database transaction so both swap legs and season roster changes either succeed together or roll back together.
- Keep cash, swap and loan editing in TransfersAdmin and show deals through shared TransferRows; previous-season squads resolve from season roster snapshots rather than current player clubs.
- Register each new player's introduction-season roster in an invoker database trigger so player creation and transfer eligibility are atomic; club statistics use the season-eligible clubs registry rather than a static list.
- Public fixture lists use the shared fixture filter with selected-season league and knockout matches; keep the league-only standings input separate so knockout visibility never changes table points.
- Finance uses a single immutable activation timestamp and creation-time filtering in both its queries and shared ledger; historical transfers remain intact but never affect opening balances.
- Timelag: season_rosters holds per-season membership and market_value; removing a player deletes only that season's roster row, and past seasons read market value from their snapshot so later edits never rewrite history.
- Leg, History finish and 3rd place logic live in src/lib/season-outcomes.ts so fixture lists and History share one source.
- Golden Glove/Wall come only from admin rows in season_award_picks (top 4); never auto-calculate them.
- Live goal sync polls the league query every 3s only while a match is live, as a fallback for sleeping mobile realtime connections.

- From Season 3, a player's club and loan come from that season's season_rosters row through squadMembership (src/lib/squad-membership.ts); players.team_slug is only a fallback. Players with no row are `inSquad: false`. Seasons 1 and 2 are unchanged.
- "Remove from season" never deletes the player; permanent deletion only happens through DeletePlayer, which lists affected records and needs the typed name.
- AppShell shows LeagueLoading placeholders until seasons, clubs and league data have loaded (useLeagueReady); pages without league data pass needsLeague={false}.
- Season 3+ display rules use SQUAD_RULES_FROM_SEASON: REP markers, the lineup Stats/Market value switch, the full table Next crest, all-time head-to-head and the Hierarchy tab. Seasons 1 and 2 keep their old views.
- Hierarchy order is stored in season_rosters.squad_order (nullable integer). Until that column exists, canSaveHierarchy is false and the order falls back to captain, vice captain, then market value.
- From Season 3 a club's Table tab is labelled Summary (same /table address) and shows BestLineup. The pick lives in src/lib/best-lineup.ts: most used formation from completed matches only, because unplayed fixtures always store 2-2. Player.saves is optional and shows by itself once it is filled in.
- Lineups are entered by position in AdminLineupEditor: position names come from the formation (src/lib/lineup-slots.ts), position_index is the place 0-4, and formation is saved there, not in Fixture details. From Season 3 an empty place stays empty on the pitch.
- Team of the Week (Season 3+) lives in src/lib/team-of-week.ts. It needs a public.team_of_week_picks table: season integer, matchday integer (first of the pair, 0 = Team of the Season), slot integer 0-4, player_id uuid references players on delete cascade, formation text, unique (season, matchday, slot), public read and admin write like season_award_picks. Until it exists useTeamOfWeek reports available: false and saving is disabled.
- Player form includes the previous season from Season 3, marked "Last season".
- The home page is /table. From Season 3 it adds HomeSections; which matches it lists is decided in src/lib/home-matches.ts (first two matchdays with a match left, else playoffs once the league is finished).
- From Season 3: LiveMoments replaces GoalCelebration on live matches (pop-ups queue one by one), the timeline ends with the shootout kicks, and Home can switch to PlayoffBracket (src/lib/bracket.ts).
- Player profiles have a Career tab from Season 3 (src/lib/player-career.ts): goals, assists and total G/A per season from Season 2 on, with saves instead of G/A for goalkeepers.
- Extra time and penalties in the referee view depend on tieState (src/lib/season-outcomes.ts): the total over both legs in a second leg, never in a first leg.
- The public site is closed by MaintenanceGate until REOPENS_AT in src/lib/maintenance.ts (1 January 2027, 12:00 PM IST), then opens by itself, as the league admin asked. Admin pages and Lovable previews stay open; /maintenance shows the page itself. Do not open it earlier unless the league admin asks.
- Upcoming Season 3+ matches open on a Preview tab (src/components/match-preview.tsx, src/lib/match-preview.ts): comparison and players to watch use each club's or player's last five matches, rolling from last season into this one. Likely lineups were removed on purpose: who plays depends on availability, so do not predict them.
- Fees of recorded transfers in every season are corrected with TransferFeeEditor (rules in feeChange, src/lib/transfer-deals.ts). It changes only fee_cr and fee_payer_slug, never squads; finance ledgers read the same row.
- Records (src/routes/records.tsx, src/lib/records.ts) cover every season, Season 1's recorded matches included. Keep season or career totals out: they belong in Player Stats. The exception is one club's view (?club=slug), which adds that club's all-time top scorer, top assister and most saves, counting only what players did for it. Most saves in a match reads MatchLineup.saves (that player's saves in that match) and fills in once league-data sets it.
- Player Stats and Club Stats have no season filter of their own: they follow the season chosen in the menu through useLeague(), including that season's squads and market values. Awards and medals count every finished season. Player Stats also has a switch (?scope=all) that adds up every season from Season 2. Award filters always use all seasons, whatever the address says.
- Season 2 uses the newer pages too (NEW_PAGES_FROM_SEASON = 2): Home with bracket, Records, REP markers, Stats/Market value lineups, shootout timeline, Career, Summary and Hierarchy. SQUAD_RULES_FROM_SEASON = 3 still decides player clubs, lineup places and Team of the Week; never lower it, or Season 2 clubs change. Before Season 3 the league winner went straight to the Final (topSeedSkipsSemiFinal).
- The Career tab charts market value per season (careerValues): past seasons read season_rosters.market_value, so enter new values only on the profile and never overwrite an old season's row.
- In League Admin, market value and captain/vice captain edits belong to the season being viewed: a past season writes season_rosters, the newest one writes players (marketValueStore in src/lib/squad-membership.ts). Never write players.market_value while editing a past season; a database trigger copies it into the newest season.
- Club Comparison (src/routes/compare-clubs.tsx, src/lib/club-compare.ts) shares CompareRow (src/components/compare-row.tsx) with match previews. Trophies (clubTrophies) are playoff finishes, as on the History tab, and Club Stats uses the same count for Gold, Silver and Bronze. Club Finance in Club Stats is always the latest balance (clubBalance), never a season's; player awards count for the club the player was at that season. Its Power rankings card reads `powerRankings` for the season being viewed.
- Full-time celebrations (src/components/result-celebration.tsx, src/lib/match-result.ts) play on Home and the match page when a watched match goes from live to completed, and can be replayed from any finished match. Home shows ChampionsCard once a season's Final is over.

- Timeline scores: `src/lib/match-timeline.ts` orders events by when the referee saved them (`recordedAt`), because minutes overlap between first-half added time and the second half. Never sort by minute alone. Scores are hidden when goals are missing or their order is uncertain.

- Celebration sound: `src/lib/celebration-sound.ts` plays `public/sounds/*.mp3`. Browsers block sound until the visitor taps, so unlock inside a tap and never assume it plays.

- Badges and names are always clickable. `TeamCrest` opens the club by itself, even inside a match row (`link={false}` turns it off). For a badge with its name use `ClubLink`, or `NameTap` when it sits inside another link. Link clubs to `/teams/$teamSlug/table`: `/teams/$teamSlug` alone is an empty page.
- Search: `src/components/site-search.tsx`. It covers players from every season; a player missing from the viewed season gets a button to switch season on the profile page.

- Transfer history (Career tab): `src/lib/transfer-history.ts` joins recorded transfers with season squads. A Season 3 club change with no transfer is shown as the league rebalance, so do not add made-up transfers for it.

- Power Rankings: `src/lib/power-rankings.ts` is a formula, not an AI model. Squads on past days are found by undoing transfers (`squadsOn`), so the arrows need nothing stored. The four parts and their weights (average value 50, super value 10, form 20, player form 20) were chosen by the league admin. Form and player form use the last five games, rolling over from last season (league admin's choice). `teamForm` keeps a win from lowering a club's form and a defeat from raising it; a club with no matches counts as average. Form is scored on a fixed scale (`FORM_SPREAD`), never against the other clubs, or a winner can drop when the loser moves the average. Keep `WEIGHTS` in step with the "How it works" card. `RatingParts` shows the value in crores and the league place beside each score, because a score like 75 on its own was mistaken for a low value.

- Average value (`averageValue` in `src/lib/market-value.ts`) divides by at least 5 players. Always use it instead of dividing by squad size.

- Win chances in match previews (`src/components/win-chance.tsx`, `matchChances`) and the rating graph (`src/components/rating-graph.tsx`, `ratingHistory`) both read the Power Rankings; load their data with `useRankingData`. Clubs show both on their Summary tab (`ClubPowerRanking`). League matches always keep at least 1% for a draw; playoffs have none.

- Live win chances (`src/lib/live-chances.ts`) start from the Power Rankings and move with the score, clock, first-leg lead and shootout. `WinChance` shows them on live matches and the pre-match version in previews; keep the two equal at kick-off. A red card leaves a club a player short for the rest of the match, a yellow costs 1 to 2 points, and an untaken penalty moves the chances 80% of the way to a goal (all requested by the league admin).

- Fixture difficulty (club Summary, under Team form): `src/lib/fixture-difficulty.ts` colours the next three matches by win share from the Power Rankings: easy from 60%, hard under 40%.

- Practice match (League Admin tab): `src/components/practice-match.tsx` runs the real AdminLiveMatch controls and MatchView on a pretend match kept in page state. AdminLiveMatch saves only through its `store` (src/lib/match-store.ts); never call supabase from it directly, or practice would write to real data.

- Live table: `StandingsTable` counts league matches in progress at their current score (`src/lib/live-table.ts`) and shows places gained. `standings` from useLeague stays official, so playoffs and records never use live scores.
- Match facts (`src/lib/match-facts.ts`): at most four short lines in a preview, built only from recorded results and transfers.

- Debut tags in lineups come from `src/lib/debuts.ts` (Season 3+, new to the club, never replacements). Match pages move between the matches of a matchday with `MatchSwiper`; keep `replace` so Back leaves the match page.

- Competition filter: `competitionOf` in `src/lib/match-fixtures.ts` decides league or playoffs. Fixtures & Results has it as a dropdown; club Fixtures and Results tabs use `CompetitionMatches`, whose buttons appear only when the list has both kinds.

- Playoff chances (Home, Season 3+): `src/lib/playoff-chances.ts` plays out the matches still to come 10,000 times with the same chances as match previews and live matches (`chancesNow`), and real BFL scorelines. The random numbers are seeded, so every phone shows the same result. Certain means mathematically settled; anything else stays between 1% and 99%. Semi-finals count as two legs until they are scheduled.
- What If (`src/routes/what-if.tsx`, `src/lib/what-if.ts`): visitors type scores for league matches still to come and see the table and the Power Rankings change (`whatIfRankings`, same formula through `rateClubs`). From Season 3 they can also try transfers (`src/components/what-if-transfers.tsx`): pretend moves and swaps dated after every result so far, so past matches keep the squads that played them. Each player can be in one deal, and fees are left out because they never change a rating. Scores and deals stay in page state only; never save them, and never call `adminDb` or `supabase` from this page.

- Player web (Player Stats tab, Season 2+ through `WEBS_FROM_SEASON`, kept there by the league admin so people can see how webs work): `src/lib/player-web.ts`, `src/components/player-web.tsx`. The league admin chose the corners: every outfield player goals, assists, G/A, discipline, penalties, POTM; keepers total saves, save %, discipline, POTM, G/A, defence. "Penalties" is three equal parts of 33 points, set by the league admin: earned (rank per game, none is 0), conversion (real percentage, 21 of 33 for someone who never took one) and given away (none is all 33, one or more per game is 0; Season 2 never recorded them, so everyone gets 33). "Defence" means goals conceded per game. Someone who plays 3+ games both in goal (started there or has saves) and outfield gets two webs. Saves fill in from `MatchLineup.saves`.
- Warnings and matches banned belong to one season (`src/lib/season-discipline.ts`). The database holds one running total per player, so Season 2's are fixed in code and Season 3 is the rest. Always read them through `offencesIn` (useLeague does) and save through `offencesToStore`. Before Season 4, store them per season in the database.

- Penalty details (Season 3+, `PENALTY_DETAILS_FROM_SEASON` in `src/lib/penalty-saves.ts`): `match_penalty_events.event_type` also takes "saved" (the keeper) and "conceded" (who gave it away); its check constraint must allow all four. They never play a live pop-up. Penalty Save % is saves out of saves plus penalties scored past that keeper; one that missed the goal counts as neither. In the player web, penalties given away are part of the outfield Penalties corner, where fewer is better.

- Web comparison (`src/components/web-comparison.tsx`, Player Comparison): only webs with the same corners are drawn on top of each other (`webShape`), one chart per set of corners. The highlighted player is green, the others white (one) or grey (more). Players with two webs start on the one that matches the others (`websToCompare`).

- The phone menu (Sheet in app-shell.tsx) must keep `h-dvh overflow-y-auto`: the list is taller than small screens, and without it the last pages and League admin can't be reached.

- Top bar (app-shell.tsx): the menu button, logo and search sit at the top on every screen size. On wide screens the button opens and closes the side menu, remembered per device in `src/lib/side-menu.ts`; on small screens it opens the Sheet. The bar is `h-16`, and the side menu starts below it at `top-16`.

- Undo and redo (League Admin): every save must go through `adminDb` (`src/lib/admin-db.ts`), never `supabase` directly, or it can't be undone. `src/lib/admin-history.ts` records rows before and after, groups saves within 300 ms as one action, and refuses to undo a row that changed again since. A new table with links to players or matches must be added to `CHILDREN` and `ORDER` there. New clubs can't be undone: the database has no delete rule for them. The list is kept in memory only.
- Save % (`src/lib/save-rate.ts`): saves ÷ (saves + goals conceded) × 100, chosen by the league admin, from Season 3. It reads `match_lineups.saves`, and `calculatePlayerStatistics` already returns `saves` and `savePercentage` from that column, so adding the column and the referee button is enough. Goals let in while another keeper was on don't count against a player. A keeper left blank in a match where someone's saves were entered counts as 0.
- Player web rating (`ratingOf` in `src/lib/player-web.ts`), weights set by the league admin: outfield goals 20, assists 20, G/A 20, penalties 15, POTM 15, discipline 10. Keepers: save % 35, total saves 20, defence 15, POTM 15, discipline 10, G/A 5. Corners with nothing recorded (saves in Season 2) are left out and the others share their weight. The site calls it "Web rating" (plain "rating" is a club's, in Power Rankings). `WebRatingGuide` explains it to visitors on the web card, Player Comparison and the Web Rating filter; keep its words in step with the formula. Goals, assists, G/A, POTM and total saves are the player's per-game number as a share of the best (`BY_SIZE`), never a rank; defence is the fewest conceded per game divided by the player's. Apart from discipline, keeper webs compare only with players on 3+ games in goal, counting those games.
- `usePlayerRatings` (`src/lib/use-player-ratings.ts`) gives the web rating anywhere stats are shown: Player Stats filter, Player details, squad tables, both comparisons, Career, players to watch and Home's top players. Use it for any new stats list; never work ratings out separately.
- Clean sheets and goals conceded (`keeperRecord`) are only on the profiles of keepers and players with 3+ games in goal, counting games in goal. The league admin does not want them in webs or Player Stats, and does not want release clause in Player Comparison.
- Hat-tricks (`hatTricks`) are matches with three goals or more, one per match, leaving out own goals and replacement games. Shown in Player Stats, Player details and Player Comparison. Every Player Stats filter is also in Player Comparison, except release clause and awards.
- Club names: `getTeam`/`teamName` in `src/lib/league.ts` read the clubs loaded from the database (`setKnownClubs`); the lists in that file are only the fallback until they load. Never list clubs from `teams` there, use `useClubs`. A crest uploaded in League Admin wins over the built-in one. The team route has no `notFound` loader on purpose: new clubs are unknown until the club list loads.
- The match form in League Admin (`MatchEditor`) must follow the match while it is open: the live controls change status and score, and Save result writes them back with the Player of the Match.
- On phones, tables keep their number column on screen: Player Stats shows only the club badge there (`nameOnPhones={false}`). Don't add a `min-w` that is wider than a phone to short tables.
- The league admin renamed four clubs on 26 December 2026. Slugs never changed: `arsenal` is PSG, `juventus` is AC Milan, `chelsea` is Bayern, `barcelona` is Manchester United, and `ac-milan` is Manchester City. Always show names through `teamName`, never from the slug.
- Player pickers: every dropdown that lists players from more than one club uses `PlayerOptions` (`src/components/player-options.tsx`), which groups them under their club for the season being viewed (asked for by the league admin). Use it for any new picker. Team of the Week keeps most goals and assists first inside each club; the rest are A to Z.
