# Self-hosted recipe tools: findings

Status: research, Dec 27 2026. CookCLI, Mealie and Tandoor (the three in `TODO.md`) were run
locally and tested through their CLI/API. Everything under "Other options" is **desk research
only**; none of it was installed.

**Decision (Dec 27 2026):** going with CookCLI. The first recipe card is
[issue #1](https://github.com/sinback/redbeansand/issues/1). Pantry tools are on hold while sinback
looks into them.

## Recommendation

**Use CookCLI (Cooklang) as the recipe store, and build the redbeansand parts on top.**

- It fits how the calendar already works: plain files on disk, a CLI that prints JSON, and the
  app rendering it (`khal list --json` becomes `cook recipe -f json`). No daemon, database or
  login.
- Timers are named and structured in the recipe text (`~check braise{3%hours}`), which is what
  the timer and notification integration needs.
- A low-energy card is a one-line file.
- What it lacks (unit conversion, interleaving) we'd have to build anyway: none of the three
  plans interleaved kitchen tasks.

**Choose Mealie instead** if importing lots of recipes from websites, or a polished phone/web UI,
matters more than simplicity. Tandoor has the best data model for unit conversion, but it's the
most work to run and gives redbeansand little that we'd use.

## Side by side

| | CookCLI 0.43.1 | Mealie 3.33.0 | Tandoor 2.7.12 |
|---|---|---|---|
| Storage | `.cook` text files | SQLite or Postgres | Postgres recommended; SQLite works, but its docs say not in production |
| Runs as | one binary, server optional | Python server + Nuxt UI | Django server + Vue UI |
| Memory (RSS) | 21 MB (server) | 474 MB, after using the ingredient parser | ~325 MB (master + 1 worker) |
| Fetch one recipe | 1 ms | 11 ms | 32 ms |
| Auth for a local widget | none needed | bearer token | bearer token |
| Step timers | named, any number per step, with units | one duration per step (seconds), no name | one integer per step (`time`), plus a step name |
| Scaling | in CLI and API | not tested | not tested |
| Import from a URL | fetches; converting to Cooklang needs an LLM API key | worked with no key | worked with no key |
| "3 cloves garlic, minced" into fields | you write the markup | yes (NLP or rule-based) | yes |
| Volume to weight | no | no per-food conversion found | yes, per-food rules |
| Pantry | yes (`pantry.conf`) | no API for it found | yes (inventory API) |
| License | MIT | AGPL-3.0 | AGPL-3.0 + Commons Clause (no selling) |
| GitHub stars | 1.5k | 14.3k | 8.8k |

All three had commits within the past week. Memory and latency are single quick runs with almost no
data on this machine (latency: median of 20 requests), so treat them as rough.

## What I tried

Sample recipes matched the TODO: cheese and crackers, cookies (bake + cool timers), and a beef day
(1 lb for fajitas, 3 lb for a braise).

### CookCLI

- The whole cheese and crackers card:
  `Put @crackers{8} and @cheddar{40%g} on a #plate{}. Eat.`
- `cook recipe Cookies.cook -s 2 -f json` doubled the ingredients and left the timers alone
  (`"scalable": false`), which is the right default, though a bigger braise may need longer.
- A `.menu` file that references both beef recipes gave one shopping list with
  `beef chuck 4 lb`. So totals across a split work; the order of tasks doesn't.
- The server picks up file edits without a restart.
- **Units aren't converted when adding up.** `1 cup` + `2 cups` came out as `1 cup, 2 cups`, and
  `1 tbsp` + `3 tsp` stayed separate. A pantry entry in `cup` didn't match a recipe in `cups`, so
  nothing was subtracted. We'd normalize units ourselves.
- `cook import URL` failed without an API key. `--skip-conversion` still returns clean
  text and metadata.
- Not in Arch's repos. The AUR has `cookcli-bin` at 0.43.1; the source package `cookcli` is behind
  (0.34.0).

### Mealie

- URL import and the ingredient parser both worked well. The parser got 5 of 5 test lines right in
  NLP mode; the rule-based mode missed "salt to taste".
- Imported steps had no durations and imported ingredients stayed as unparsed text, so an imported
  recipe wouldn't drive timers until edited.
- 200 API paths, including meal plans, shopping lists and webhooks.

### Tandoor

- After adding the rule "1 clove garlic = 3 g", a recipe with 3 cloves also reported 9 g through
  the API. This is the closest existing match to the conversion idea in the TODO.
- It can query USDA FoodData Central (endpoint seen in the code, not tested).
- Its URL import left weights in food names ("(142g) light brown sugar").

### Limits of this test

Docker wasn't running at the time, so Mealie and Tandoor ran from source on
SQLite, **API only**. I didn't build their web UIs, so I can't judge how they look or feel.
Tandoor ran without its LDAP and SAML packages. Neither setup is how you'd deploy them.

## Unit conversion: USDA data

The TODO's idea holds up, using the right dataset. FoodData Central is public domain (CC0), and its
bulk CSVs have a `food_portion` table of household measures and gram weights.

- **SR Legacy (2018, final) is the one to use:** 7,793 foods, 7,533 of them with portions, in a 5.8 MB zip.
- **Foundation Foods (Oct 2026) is newer but patchy:** the raw garlic, all-purpose flour and stick
  butter entries I checked have no portions.

| Food (SR Legacy) | Weights |
|---|---|
| Garlic, raw | clove 3 g, tsp 2.8 g, cup 136 g |
| Onions, raw | medium 110 g, large 150 g, cup chopped 160 g |
| All-purpose flour | cup 125 g |
| Butter, salted | tbsp 14.2 g, stick 113 g, cup 227 g |
| Sugar, granulated | tsp 4.2 g, cup 200 g |
| Egg, whole | large 50 g |
| Table salt | tsp 6 g, tbsp 18 g |

Two catches. Units are free text ("cup, chopped", "medium (2-1/2" dia)"), so they need parsing. And
sources disagree: King Arthur's cookie recipe counts a cup of flour as 120 g. A small table of
the ingredients you actually use, seeded from SR Legacy with your own overrides, beats
importing all of it. It works offline, with no API key.

## Other options (not installed)

From each project's README and GitHub metadata. Say which, if any, you want set up.

| Tool | What it is | For us | Against |
|---|---|---|---|
| [Grocy](https://github.com/grocy/grocy) (MIT, 9.8k stars) | Groceries and household stock manager, with recipes | Strongest candidate if the **pantry** becomes the main point; PHP + SQLite, no Docker needed | Heavy data entry; needs PHP and a web server |
| [KitchenOwl](https://github.com/TomBursch/kitchenowl) (AGPL, 4.0k) | Shared grocery list + recipes, native apps | Good phone shopping list | Calls itself a public alpha; aimed at households |
| [RecipeSage](https://github.com/julianpoy/RecipeSage) (AGPL for personal use, 1.0k) | Recipe keeper, planner, shopping lists; offline PWA | Widest import list; scaling and unit conversion | Recommended setup is Docker Compose |
| [Norish](https://github.com/norish-recipes/norish) (AGPL, 1.7k) | Realtime shared recipe app | Modern | Beta; needs Postgres, Valkey and a page-rendering service |
| [CookTrace](https://github.com/TraceApps/cooktrace) (AGPL, 0.2k) | Recipes, pantry, cook diary | Step timers, pantry matching, optional MCP server | Small project; Docker |
| [Vanilla Cookbook](https://github.com/jt196/vanilla-cookbook) (GPL-3.0, 0.2k) | Minimal recipe manager | Cups-to-grams for thousands of ingredients; worth reading for our converter | Small project |
| [Recipya](https://github.com/reaper47/recipya) (GPL-3.0, 0.4k) | Simple family recipe manager | Automatic metric/imperial | Mid-rewrite in Rust; this repo is due to be archived |
| [Nextcloud Cookbook](https://github.com/nextcloud/cookbook) (AGPL, 0.7k) | Recipe app inside Nextcloud | Only if you already run Nextcloud | Needs Nextcloud |

My pick to try next would be Grocy, and only once pantry tracking matters.

## Suggested next steps

1. Pick a recipe folder (its own git repo would sync it between computers) and write 5 to 10 real
   low-energy cards.
2. Add `app/lib/cook.ts`, modeled on `app/lib/khal.ts`: run `cook recipe -f json`, parse, unit-test.
3. Build the recipe card, with each Cooklang timer as a button that starts a redbeansand timer
   (depends on the timer work in [issue #5](https://github.com/sinback/redbeansand/issues/5)). Cooklang has no priority field, so noisy vs quiet
   needs our own convention, such as recipe metadata keyed by timer name.
4. Build the converter from the USDA table above.
5. Interleaving last. It needs data Cooklang doesn't hold: which steps are hands-on, and what
   depends on what.

## Sources

[CookCLI](https://github.com/cooklang/cookcli) ·
[Mealie](https://github.com/mealie-recipes/mealie) ·
[Tandoor](https://github.com/TandoorRecipes/recipes) ·
[FoodData Central downloads](https://fdc.nal.usda.gov/download-datasets) ·
[FoodData Central API guide](https://fdc.nal.usda.gov/api-guide) (licensing) ·
[test import recipe](https://www.kingarthurbaking.com/recipes/chocolate-chip-cookies-recipe)
