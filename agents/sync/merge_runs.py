#!/usr/bin/env python3
"""Merge finished agent runs into agents/data/runs.json.

This is the merge step for the run-log sync. The sync reads the finished
task-agent transcripts, builds one candidate object per finished run, and
passes them here. The script validates every record, skips anything already
recorded, and never fills in a performer it cannot name.

Usage:
  python3 merge_runs.py --runs data/runs.json --candidates candidates.json --out runs.json
  python3 merge_runs.py --runs data/runs.json --check

Candidate object, one per finished run:

  {
    "source_agent_id": "agent-01...",                 required, the agent that did the work
    "source_last_event": "2026-12-31T06:15:56+05:30", required, its last transcript event
    "task": "What the run was asked to do",
    "started": "2026-12-31T06:12:18+05:30",
    "finished": "2026-12-31T06:15:56+05:30",
    "status": "completed" or "blocked",
    "outcome": "What came back, including anything that failed",
    "performed_by": "learning",                       optional, omit if unsure
    "reported_by": "chief-of-staff",                  optional
    "links": [{"label": "text", "url": "https://..."}]
  }

What it enforces:
  - a candidate whose (source_agent_id, source_last_event) pair is already on
    a record, or whose agent is in sync.reviewed_agent_ids, is skipped;
  - the record id is derived from the finish time and the task, so the same
    run cannot land twice under two ids;
  - performed_by must be one of the five agent ids or absent. It is never
    defaulted to reported_by.
"""

import argparse
import json
import re
import sys
from datetime import datetime, timedelta, timezone

AGENT_IDS = {"chief-of-staff", "career", "learning", "technical", "personal"}
STATUSES = {"completed", "blocked"}
IST = timezone(timedelta(hours=5, minutes=30))
REQUIRED = ["task", "started", "finished", "status", "outcome"]
SOURCE_FIELDS = ["source_agent_id", "source_last_event"]


def fail(message):
    sys.stderr.write("merge_runs: " + message + "\n")
    sys.exit(2)


def parse_ts(value, where):
    if not isinstance(value, str):
        fail("%s is not a timestamp string: %r" % (where, value))
    try:
        stamp = datetime.fromisoformat(value)
    except ValueError:
        fail("%s is not ISO 8601: %r" % (where, value))
    if stamp.tzinfo is None:
        fail("%s has no UTC offset: %r" % (where, value))
    return stamp


def slug(text, limit=40):
    words = re.findall(r"[a-z0-9]+", text.lower())
    out = ""
    for word in words:
        candidate = (out + "-" + word).strip("-")
        if len(candidate) > limit:
            break
        out = candidate
    return out or "run"


def check_record(record, where, need_source=False):
    fields = REQUIRED + (SOURCE_FIELDS if need_source else [])
    for field in fields:
        if not isinstance(record.get(field), str) or not record[field].strip():
            fail("%s is missing a value for %s" % (where, field))
    parse_ts(record["started"], where + ".started")
    parse_ts(record["finished"], where + ".finished")
    if record["status"] not in STATUSES:
        fail("%s has status %r, expected completed or blocked" % (where, record["status"]))
    performer = record.get("performed_by")
    if performer is not None and performer not in AGENT_IDS:
        fail("%s has performed_by %r, which is not one of the five agent ids" % (where, performer))
    reporter = record.get("reported_by")
    if reporter is not None and reporter not in AGENT_IDS:
        fail("%s has reported_by %r, which is not one of the five agent ids" % (where, reporter))
    links = record.get("links", [])
    if not isinstance(links, list):
        fail("%s has links that are not a list" % where)
    for link in links:
        if not isinstance(link, dict) or not link.get("label") or not link.get("url"):
            fail("%s has a link without both label and url" % where)


def check_document(data):
    if not isinstance(data, dict):
        fail("runs.json is not a JSON object")
    if not isinstance(data.get("runs"), list):
        fail("runs.json has no runs array")
    seen = set()
    for index, record in enumerate(data["runs"]):
        where = "runs[%d]" % index
        check_record(record, where)
        if record.get("id") in seen:
            fail("%s repeats id %r" % (where, record.get("id")))
        seen.add(record.get("id"))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--runs", required=True, help="current runs.json")
    parser.add_argument("--candidates", help="JSON array of finished-run candidates")
    parser.add_argument("--out", help="where to write the merged runs.json")
    parser.add_argument("--check", action="store_true", help="validate --runs and exit")
    parser.add_argument("--as-of", help="timestamp for the records-as-of stamp; defaults to now")
    args = parser.parse_args()

    with open(args.runs, encoding="utf-8") as handle:
        data = json.load(handle)
    check_document(data)

    if args.check:
        print("ok: %d runs, %d agents" % (len(data["runs"]), len(data.get("agents", []))))
        return

    if not args.candidates or not args.out:
        fail("--candidates and --out are required unless --check is used")

    with open(args.candidates, encoding="utf-8") as handle:
        candidates = json.load(handle)
    if not isinstance(candidates, list):
        fail("candidates file is not a JSON array")

    sync = data.setdefault("sync", {})
    reviewed = set(sync.get("reviewed_agent_ids", []))
    recorded_pairs = set()
    recorded_ids = {record.get("id") for record in data["runs"]}
    for record in data["runs"]:
        if record.get("source_agent_id") and record.get("source_last_event"):
            recorded_pairs.add((record["source_agent_id"], record["source_last_event"]))

    added, skipped = [], []
    for index, candidate in enumerate(candidates):
        where = "candidates[%d]" % index
        check_record(candidate, where, need_source=True)
        agent = candidate["source_agent_id"]
        pair = (agent, candidate["source_last_event"])
        if pair in recorded_pairs:
            skipped.append((agent, "already recorded with that last event"))
            continue
        if agent in reviewed:
            skipped.append((agent, "already reviewed"))
            continue
        started = parse_ts(candidate["started"], where + ".started")
        record_id = "run-%s-%s" % (started.strftime("%Y%m%d-%H%M"), slug(candidate["task"]))
        if record_id in recorded_ids:
            fail("%s would reuse id %s; give the task a distinct summary" % (where, record_id))
        record = {
            "id": record_id,
            "performed_by": candidate.get("performed_by"),
            "reported_by": candidate.get("reported_by"),
            "task": candidate["task"].strip(),
            "started": candidate["started"],
            "finished": candidate["finished"],
            "status": candidate["status"],
            "outcome": candidate["outcome"].strip(),
            "links": candidate.get("links", []),
            "source_agent_id": agent,
            "source_last_event": candidate["source_last_event"],
        }
        data["runs"].append(record)
        recorded_ids.add(record_id)
        recorded_pairs.add(pair)
        added.append(record_id)

    data["runs"].sort(key=lambda record: parse_ts(record["finished"], "finished"), reverse=True)
    stamp = args.as_of or datetime.now(IST).replace(microsecond=0).isoformat()
    data["as_of"] = stamp
    sync["last_sync"] = stamp
    sync["script"] = "agents/sync/merge_runs.py"

    with open(args.out, "w", encoding="utf-8") as handle:
        json.dump(data, handle, indent=1, ensure_ascii=False)
        handle.write("\n")

    print("added %d, skipped %d, total %d" % (len(added), len(skipped), len(data["runs"])))
    for record_id in added:
        print("  + " + record_id)
    for agent, reason in skipped:
        print("  = %s (%s)" % (agent, reason))


if __name__ == "__main__":
    main()
