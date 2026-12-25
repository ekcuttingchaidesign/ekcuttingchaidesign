# How this profile is made

GitHub shows the `README.md` of a public repository named after its owner on the owner's profile.
This one holds a single picture, `assets/profile.svg`, drawn as a Figma file.

- **`profile.config.json`** is the copy: name, role, bio, career, links, the game's card, and which
  repos count. Change it and push; the picture is drawn again.
- **`scripts/season.mjs`** reads the year out of git for each repo: every branch and every author,
  by India's days. GitHub's own graph counts only commits you authored on a default branch.
  It also fits a `cubic-bezier` to the year's running total: the Motion card draws that curve and
  moves a ball by it, so the easing changes as the year does.
- **`scripts/render.mjs`** draws the SVG. Every move is CSS inside the file, because a picture in a
  README cannot run script. Fonts and images are embedded for the same reason. With "reduce motion"
  on, it is the finished picture, still.
- **`.github/workflows/refresh.yml`** builds it every half hour and commits only when it changed.
  All four repos are public, so it needs no token. If one goes private, add a fine-grained token
  that can read it as the secret `PROFILE_TOKEN`; until then that repo keeps its last figures
  (`data/season.json`).

Build it by hand:

```bash
node scripts/build.mjs
```

Fonts are Inter, Geist Mono and Jaro (SIL Open Font License, texts in `fonts/`), cut down to the
letters used. `img/` holds the profile picture and the game's cover and logo at the sizes drawn.
