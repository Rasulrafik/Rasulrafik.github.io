# Agent Control Center

A static GitHub Pages site for completed work from five agents. The page reads `data/runs.json`; it does not receive live events or detect finished runs on its own. A completed run must be added to that file after its result is confirmed.

## Files

- `index.html` contains the page structure.
- `data/runs.json` contains the agent list and completed-run records.
- `assets/app.js` renders the cards, run log, and agent detail views.
- `assets/style.css` contains the page styles.

## Agent IDs

| ID | Name |
| --- | --- |
| `chief-of-staff` | Jarvis |
| `career` | Vision |
| `learning` | Edith |
| `technical` | Friday |
| `personal` | Ultron |

## Recording a run

Append a record to the `runs` array in `data/runs.json` only after the work has finished and its outcome is verified. Use this shape:

```json
{
  "id": "run-20261231-0900-example",
  "performed_by": "technical",
  "reported_by": "chief-of-staff",
  "task": "What the run was asked to do",
  "started": "2026-12-31T09:00:00+05:30",
  "finished": "2026-12-31T09:12:00+05:30",
  "status": "completed",
  "outcome": "What came back, including anything that failed.",
  "links": []
}
```

Attribution is split on purpose:

- `performed_by` is the agent that actually did the work. Use the agent assigned to and responsible for the completed work, confirmed by the task and its completion report. Do not use the person or agent who only forwarded the report.
- `reported_by` is the agent that relayed the completed result to the log. Keep this separate from `performed_by` when the work was delegated.
- The page uses `performed_by` for the Agent column, agent cards, and each agent's history. It never substitutes `reported_by` for a missing performer. A missing or unknown performer appears as `Unattributed` in the run table rather than being credited to the reporter.

Use one of the IDs above for both fields. Older records may omit `reported_by`; new records should include it. Use `completed` or `blocked` for `status`, and an empty array when there are no links. Keep task summaries concise and avoid adding private details that are not needed to identify the work.

## Scope

This page records finished runs, not live status. It cannot see a run in progress. An agent with no completed runs is quiet. Pause, resume, and stop are handled where the agents actually run, not on this page.

## Publishing

The site lives at `https://rasulrafik.github.io/agents/`. The source files are in the `agents/` folder of the `Rasulrafik.github.io` repository. Changes to the `main` branch publish through GitHub Pages.
