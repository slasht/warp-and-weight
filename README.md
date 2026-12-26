# Warp & Weight for Hevy

Your training year, woven. An independent companion for [Hevy](https://www.hevyapp.com): https://warp-and-weight.pages.dev

- One row is one week. One thread is one set (warm-ups do not count). Six columns: legs, back, chest, shoulders, arms, core.
- Bare cloth is a muscle that was not trained. That makes a dropped muscle easy to see, even when the training went on.
- A diamond is the best of that exercise so far in the period. Gold border stitches are the days with a workout.
- "Read this rug" names muscles that are missing, the longest gap in training weeks, breaks and the way back, a change of share between the two halves, and the longest streak. Click one to see the rows behind it.
- A table shows the same numbers. The rug can be saved as a large picture.

## Try it without a workout log
The page opens with a sample rug. It is made up, and it says so.

## How it uses Hevy
OAuth with two read-only scopes: `read-workout` and `read-exercise`. Cloudflare Pages Functions exchange the code, keep the access token in an encrypted HttpOnly cookie for one hour at most, drop the refresh token, and pass on only the fields the rug needs. There is no database. See `public/privacy.html`.

## Rules for the numbers
- A set counts once, for the primary muscle group that Hevy gives the exercise. Cardio, full body and "other" are in the total but have no column.
- A diamond needs an estimated one-rep max (Epley, 1 to 12 reps) at least 1% higher than before, after three or more earlier sessions of that exercise in the period or the 13 weeks before it. It is not always the best ever. Assisted and bodyweight exercises get none.
- More than 36 sets for one muscle in a week are drawn as a second, darker layer.
- Weeks start on Monday, in the time zone of the browser.

## Run it
`npm test` runs the tests. For your own copy, change `CLIENT_ID` and `REDIRECT` in `functions/_lib.js`, set the secrets `HEVY_CLIENT_SECRET` and `SESSION_KEY`, then `npm run dev`.

Built with Claude Code. MIT licence. Hevy does not make, sponsor or endorse this app.
