# Agent control center

A static page on GitHub Pages that lists what five standing agents have actually finished.

- `index.html` — the page. Agent cards, the full run log, and a detail view per agent.
- `data/runs.json` — the only data source. Agents, plus one object per completed run.
- `assets/style.css`, `assets/app.js` — no build step, no dependencies.

## The five

| id | name |
| --- | --- |
| `chief-of-staff` | Jarvis |
| `career` | Vision |
| `learning` | Edith |
| `technical` | Friday |
| `personal` | Ultron |

Names are display only. The ids are what `agent` in a run must match.

## Adding a run

A record is written when a run ends, never before. Append to `runs` in `data/runs.json`:

```json
{
  "id": "run-20261231-0900-example",
  "agent": "career",
  "task": "What the run was asked to do",
  "started": "2026-12-31T09:00:00+05:30",
  "finished": "2026-12-31T09:12:00+05:30",
  "status": "completed",
  "outcome": "What came back, including anything that failed.",
  "links": [{ "label": "Where to look", "url": "https://..." }]
}
```

`status` is `completed` or `blocked`. `links` may be empty. Keep `agent` to one of the ids in the `agents` array.

## What it will not do

No live status. The page cannot see a run in progress, so it shows none. An agent with no runs renders as quiet. Pause, resume and stop live where the agents actually run, not here.

## Publishing

Lives at `https://rasulrafik.github.io/agents/`, so these files go in the `agents/` folder of the `Rasulrafik.github.io` repo. All paths are relative, so the subfolder works unchanged.
