# Agent Control Center

A static GitHub Pages site for completed work from five agents. The page reads `data/runs.json` when it loads. It cannot see a run in progress, and it does not notice a finished run by itself: something has to write the record.

Two things write it, both into the same file and the same shape.

- **The run-log sync**, a scheduled agent, reads the finished task-agent transcripts and merges every run that is not recorded yet. This is the normal path, and it is why a run no longer depends on someone remembering to write it down.
- **A hand append**, by the agent whose run just finished, when a record needs wording only that agent can give.

`sync/merge_runs.py` is the merge step behind both. It validates each record, skips anything already recorded, and never fills in a performer it cannot name.

## Files

- `index.html` contains the page structure.
- `data/runs.json` contains the agent list and the recorded runs.
- `assets/app.js` renders the cards, run log, and agent detail views.
- `assets/style.css` contains the page styles.
- `sync/merge_runs.py` merges new run records into `data/runs.json`.

## Agent IDs

| ID | Name |
| --- | --- |
| `chief-of-staff` | Jarvis |
| `career` | Vision |
| `learning` | Edith |
| `technical` | Friday |
| `personal` | Ultron |

## How a run gets recorded now

Each sync pass does four things.

1. Read the finished task-agent transcripts. A task agent counts as finished when its transcript ends on a `hold` and it reported back at least once:

```sql
WITH done AS (
  SELECT agent_id,
         min(ts) AS started,
         max(ts) AS finished,
         max(CASE WHEN kind = 'tool_completed' AND text LIKE 'Tool: hold%' THEN 1 ELSE 0 END) AS ended_on_hold,
         max(CASE WHEN kind = 'tool_completed' AND text LIKE '%"status":"queued"%' THEN 1 ELSE 0 END) AS reported_back
  FROM chat_events
  WHERE ts >= '<time of the last sync>'
  GROUP BY agent_id
)
SELECT d.agent_id, c.title, d.started, d.finished
FROM done d JOIN chats c ON c.agent_id = d.agent_id
WHERE d.ended_on_hold = 1 AND d.reported_back = 1
ORDER BY d.finished DESC;
```

2. Build one candidate per run that is not already recorded. The task and the outcome come from the agent's own report. Read the report; never summarise from the title alone.

3. Merge and validate:

```bash
python3 sync/merge_runs.py --runs data/runs.json --candidates candidates.json --out runs.json
```

The script skips a candidate whose agent and last event are already on a record, or whose agent is listed in `sync.reviewed_agent_ids`. It refuses a record with a missing field, a bad timestamp, an unknown agent id, or a reused id, and it prints what it added and what it skipped.

4. Commit `data/runs.json`, then open the live page and check the new rows render.

### What the sync does not do

- **It does not invent a run.** A run that was cancelled, failed before it reported, or produced nothing gets no row. Those agents go into `sync.reviewed_agent_ids` so they are not looked at again.
- **It does not record a run twice.** Every record carries `source_agent_id` and `source_last_event`. `sync.reviewed_agent_ids` marks one-off agents that have already been accounted for.
- **It does not credit the reporter.** `performed_by` is the agent that did the work. When that is not clear, leave the field out: the page shows `Unattributed`, which is honest, and the question goes back to the owner.

### Out of scope

- A run in progress. The page never shows one.
- Background maintenance cycles from the standing dashboard-refresh agent. It is not one of the five agents, and the owner has not said which one its work belongs to.

## Recording a run by hand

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
 "links": [],
 "source_agent_id": "agent-01...",
 "source_last_event": "2026-12-31T09:12:00+05:30"
}
```

Attribution is split on purpose:

- `performed_by` is the agent that actually did the work. Use the agent assigned to and responsible for the completed work, confirmed by the task and its completion report. Do not use the person or agent who only forwarded the report.
- `reported_by` is the agent that relayed the completed result to the log. Keep this separate from `performed_by` when the work was delegated.
- The page uses `performed_by` for the Agent column, agent cards, and each agent's history. It never substitutes `reported_by` for a missing performer. A missing or unknown performer appears as `Unattributed` in the run table rather than being credited to the reporter.
- `source_agent_id` and `source_last_event` are how the sync recognises a run it has already merged. Leave them off only when the run came from no task agent at all.

Use one of the IDs above for both attribution fields. Older records may omit `reported_by`; new records should include it. Use `completed` or `blocked` for `status`, and an empty array when there are no links. Keep task summaries concise and avoid adding private details that are not needed to identify the work.

## Scope

This page records finished runs, not live status. It cannot see a run in progress. An agent with no completed runs is quiet. Pause, resume, and stop are handled where the agents actually run, not on this page.

## Publishing

The site lives at `https://rasulrafik.github.io/agents/`. The source files are in the `agents/` folder of the `Rasulrafik.github.io` repository. Changes to the `main` branch publish through GitHub Pages.
