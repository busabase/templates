export const appConfig = {
  "appName": "Self-Improving SEO Agent",
  "appId": "busa-seo-evolve",
  "appSlug": "busa-seo-evolve-app",
  "deployment": "cloud",
  "schemaVersion": 1,
  "readOnly": true,
  "spaceId": "",
  "folder": {
    "key": "busa-seo-evolve",
    "slug": "busa-seo-evolve",
    "name": "Self-Improving SEO Agent"
  },
  "airApp": {
    "slug": "busa-seo-evolve-app",
    "name": "Self-Improving SEO Agent",
    "resourceKey": "busa-seo-evolve-app"
  },
  "bases": [
    {
      "key": "goals",
      "slug": "busa-seo-evolve-goals",
      "name": "Goals",
      "description": "What the SEO work is for: one row per outcome, with how it is measured, the baseline and the target. Every report and every issue should trace back to one of these.",
      "readLimit": 50,
      "fields": [
        {
          "slug": "title",
          "name": "Title",
          "type": "text",
          "required": true
        },
        {
          "slug": "objective",
          "name": "Objective",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "measurement",
          "name": "Measurement",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "baseline",
          "name": "Baseline",
          "type": "text",
          "required": false
        },
        {
          "slug": "target-value",
          "name": "Target",
          "type": "text",
          "required": false
        },
        {
          "slug": "review-by",
          "name": "Review by",
          "type": "date",
          "required": false
        },
        {
          "slug": "status",
          "name": "Status",
          "type": "select",
          "required": false,
          "choices": [
            "active",
            "achieved",
            "paused",
            "dropped"
          ]
        }
      ]
    },
    {
      "key": "keywords",
      "slug": "busa-seo-evolve-keywords",
      "name": "Keywords",
      "description": "The keyword decisions a human made: which searches to target, which are already won, which are parked or dropped and why. The agent proposes; only a human changes a decision.",
      "readLimit": 50,
      "fields": [
        {
          "slug": "keyword",
          "name": "Keyword",
          "type": "text",
          "required": true
        },
        {
          "slug": "cluster",
          "name": "Cluster",
          "type": "text",
          "required": false
        },
        {
          "slug": "intent",
          "name": "Search intent",
          "type": "select",
          "required": false,
          "choices": [
            "informational",
            "commercial",
            "transactional",
            "navigational"
          ]
        },
        {
          "slug": "decision",
          "name": "Decision",
          "type": "select",
          "required": false,
          "choices": [
            "proposed",
            "targeting",
            "won",
            "parked",
            "dropped"
          ]
        },
        {
          "slug": "decision-note",
          "name": "Decision note",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "priority",
          "name": "Priority",
          "type": "select",
          "required": false,
          "choices": [
            "high",
            "medium",
            "low"
          ]
        },
        {
          "slug": "target-url",
          "name": "Target URL",
          "type": "url",
          "required": false
        },
        {
          "slug": "goal",
          "name": "Goal",
          "type": "relation",
          "required": false,
          "options": {
            "targetBaseSlug": "busa-seo-evolve-goals"
          }
        },
        {
          "slug": "baseline-position",
          "name": "Baseline position",
          "type": "number",
          "required": false
        },
        {
          "slug": "observed-position",
          "name": "Observed position",
          "type": "number",
          "required": false
        },
        {
          "slug": "observed-clicks",
          "name": "Observed clicks",
          "type": "number",
          "required": false
        },
        {
          "slug": "observed-at",
          "name": "Observed at",
          "type": "date",
          "required": false
        }
      ]
    },
    {
      "key": "snapshots",
      "slug": "busa-seo-evolve-snapshots",
      "name": "Search Snapshots",
      "description": "Raw observations, one row per import: the period, the date the data runs through, the totals, and the top queries and pages. Reports are written from these and nothing else.",
      "readLimit": 50,
      "fields": [
        {
          "slug": "title",
          "name": "Title",
          "type": "text",
          "required": true
        },
        {
          "slug": "source",
          "name": "Source",
          "type": "select",
          "required": false,
          "choices": [
            "search-console",
            "analytics",
            "manual"
          ]
        },
        {
          "slug": "period-start",
          "name": "Period start",
          "type": "date",
          "required": false
        },
        {
          "slug": "period-end",
          "name": "Period end",
          "type": "date",
          "required": false
        },
        {
          "slug": "data-through",
          "name": "Data through",
          "type": "date",
          "required": false
        },
        {
          "slug": "clicks",
          "name": "Clicks",
          "type": "number",
          "required": false
        },
        {
          "slug": "impressions",
          "name": "Impressions",
          "type": "number",
          "required": false
        },
        {
          "slug": "ctr",
          "name": "CTR",
          "type": "number",
          "required": false
        },
        {
          "slug": "average-position",
          "name": "Average position",
          "type": "number",
          "required": false
        },
        {
          "slug": "top-queries",
          "name": "Top queries",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "top-pages",
          "name": "Top pages",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "notes",
          "name": "Notes",
          "type": "longtext",
          "required": false
        }
      ]
    },
    {
      "key": "reports",
      "slug": "busa-seo-evolve-reports",
      "name": "Weekly Reports",
      "description": "One row per weekly cycle: what the numbers say, what last round's shipped work did, what the agent recommends, and what the human decided. The human feedback field is the raw material for Experience.",
      "readLimit": 50,
      "fields": [
        {
          "slug": "title",
          "name": "Title",
          "type": "text",
          "required": true
        },
        {
          "slug": "report-date",
          "name": "Report date",
          "type": "date",
          "required": false
        },
        {
          "slug": "snapshot",
          "name": "Snapshot",
          "type": "relation",
          "required": false,
          "options": {
            "targetBaseSlug": "busa-seo-evolve-snapshots"
          }
        },
        {
          "slug": "summary",
          "name": "Summary",
          "type": "markdown",
          "required": false
        },
        {
          "slug": "effect-review",
          "name": "Effect review",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "recommendations",
          "name": "Recommendations",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "human-feedback",
          "name": "Human feedback",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "status",
          "name": "Status",
          "type": "select",
          "required": false,
          "choices": [
            "draft",
            "sent",
            "decided"
          ]
        }
      ]
    },
    {
      "key": "issues",
      "slug": "busa-seo-evolve-issues",
      "name": "Issues",
      "description": "The work queue. One row per problem or opportunity, deduplicated by issue key: when the same problem shows up again, its occurrence count goes up instead of a new row appearing. Each row ends with what was shipped and what it did.",
      "readLimit": 50,
      "fields": [
        {
          "slug": "title",
          "name": "Title",
          "type": "text",
          "required": true
        },
        {
          "slug": "issue-key",
          "name": "Issue key",
          "type": "text",
          "required": false
        },
        {
          "slug": "issue-type",
          "name": "Type",
          "type": "select",
          "required": false,
          "choices": [
            "content-gap",
            "low-ctr",
            "ranking-drop",
            "refresh",
            "internal-links",
            "technical"
          ]
        },
        {
          "slug": "priority",
          "name": "Priority",
          "type": "select",
          "required": false,
          "choices": [
            "high",
            "medium",
            "low"
          ]
        },
        {
          "slug": "status",
          "name": "Status",
          "type": "select",
          "required": false,
          "choices": [
            "open",
            "approved",
            "shipped",
            "worked",
            "no-effect",
            "dropped"
          ]
        },
        {
          "slug": "target-url",
          "name": "Target URL",
          "type": "url",
          "required": false
        },
        {
          "slug": "target-query",
          "name": "Target query",
          "type": "text",
          "required": false
        },
        {
          "slug": "evidence",
          "name": "Evidence",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "recommended-action",
          "name": "Recommended action",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "source-report",
          "name": "Source report",
          "type": "relation",
          "required": false,
          "options": {
            "targetBaseSlug": "busa-seo-evolve-reports"
          }
        },
        {
          "slug": "keyword",
          "name": "Keyword",
          "type": "relation",
          "required": false,
          "options": {
            "targetBaseSlug": "busa-seo-evolve-keywords"
          }
        },
        {
          "slug": "first-seen",
          "name": "First seen",
          "type": "date",
          "required": false
        },
        {
          "slug": "last-seen",
          "name": "Last seen",
          "type": "date",
          "required": false
        },
        {
          "slug": "occurrence-count",
          "name": "Occurrences",
          "type": "number",
          "required": false
        },
        {
          "slug": "output-url",
          "name": "Output URL",
          "type": "url",
          "required": false
        },
        {
          "slug": "shipped-at",
          "name": "Shipped at",
          "type": "date",
          "required": false
        },
        {
          "slug": "result",
          "name": "Result",
          "type": "longtext",
          "required": false
        }
      ]
    },
    {
      "key": "experience",
      "slug": "busa-seo-evolve-experience",
      "name": "Experience",
      "description": "Lessons, one row per lesson: from the human's feedback on reports and from issues that worked or had no effect. Adopted rows are read before every weekly report and every draft; proven ones are promoted into the Editorial Standards doc or this skill.",
      "readLimit": 50,
      "fields": [
        {
          "slug": "title",
          "name": "Title",
          "type": "text",
          "required": true
        },
        {
          "slug": "type",
          "name": "Type",
          "type": "select",
          "required": false,
          "choices": [
            "editorial",
            "prioritization",
            "technical",
            "forbidden"
          ]
        },
        {
          "slug": "source-report",
          "name": "Source report",
          "type": "relation",
          "required": false,
          "options": {
            "targetBaseSlug": "busa-seo-evolve-reports"
          }
        },
        {
          "slug": "source-issue",
          "name": "Source issue",
          "type": "relation",
          "required": false,
          "options": {
            "targetBaseSlug": "busa-seo-evolve-issues"
          }
        },
        {
          "slug": "human-quote",
          "name": "Human quote",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "scope",
          "name": "Scope",
          "type": "text",
          "required": false
        },
        {
          "slug": "limits",
          "name": "Limits",
          "type": "longtext",
          "required": false
        },
        {
          "slug": "status",
          "name": "Status",
          "type": "select",
          "required": false,
          "choices": [
            "candidate",
            "adopted",
            "promoted",
            "retired"
          ]
        },
        {
          "slug": "last-verified",
          "name": "Last verified",
          "type": "date",
          "required": false
        }
      ]
    }
  ],
  "schema": {
    "folder": {
      "key": "busa-seo-evolve",
      "slug": "busa-seo-evolve",
      "name": "Self-Improving SEO Agent"
    },
    "bases": [
      {
        "key": "goals",
        "slug": "busa-seo-evolve-goals",
        "name": "Goals",
        "description": "What the SEO work is for: one row per outcome, with how it is measured, the baseline and the target. Every report and every issue should trace back to one of these.",
        "readLimit": 50,
        "fields": [
          {
            "slug": "title",
            "name": "Title",
            "type": "text",
            "required": true
          },
          {
            "slug": "objective",
            "name": "Objective",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "measurement",
            "name": "Measurement",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "baseline",
            "name": "Baseline",
            "type": "text",
            "required": false
          },
          {
            "slug": "target-value",
            "name": "Target",
            "type": "text",
            "required": false
          },
          {
            "slug": "review-by",
            "name": "Review by",
            "type": "date",
            "required": false
          },
          {
            "slug": "status",
            "name": "Status",
            "type": "select",
            "required": false,
            "choices": [
              "active",
              "achieved",
              "paused",
              "dropped"
            ]
          }
        ]
      },
      {
        "key": "keywords",
        "slug": "busa-seo-evolve-keywords",
        "name": "Keywords",
        "description": "The keyword decisions a human made: which searches to target, which are already won, which are parked or dropped and why. The agent proposes; only a human changes a decision.",
        "readLimit": 50,
        "fields": [
          {
            "slug": "keyword",
            "name": "Keyword",
            "type": "text",
            "required": true
          },
          {
            "slug": "cluster",
            "name": "Cluster",
            "type": "text",
            "required": false
          },
          {
            "slug": "intent",
            "name": "Search intent",
            "type": "select",
            "required": false,
            "choices": [
              "informational",
              "commercial",
              "transactional",
              "navigational"
            ]
          },
          {
            "slug": "decision",
            "name": "Decision",
            "type": "select",
            "required": false,
            "choices": [
              "proposed",
              "targeting",
              "won",
              "parked",
              "dropped"
            ]
          },
          {
            "slug": "decision-note",
            "name": "Decision note",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "priority",
            "name": "Priority",
            "type": "select",
            "required": false,
            "choices": [
              "high",
              "medium",
              "low"
            ]
          },
          {
            "slug": "target-url",
            "name": "Target URL",
            "type": "url",
            "required": false
          },
          {
            "slug": "goal",
            "name": "Goal",
            "type": "relation",
            "required": false,
            "options": {
              "targetBaseSlug": "busa-seo-evolve-goals"
            }
          },
          {
            "slug": "baseline-position",
            "name": "Baseline position",
            "type": "number",
            "required": false
          },
          {
            "slug": "observed-position",
            "name": "Observed position",
            "type": "number",
            "required": false
          },
          {
            "slug": "observed-clicks",
            "name": "Observed clicks",
            "type": "number",
            "required": false
          },
          {
            "slug": "observed-at",
            "name": "Observed at",
            "type": "date",
            "required": false
          }
        ]
      },
      {
        "key": "snapshots",
        "slug": "busa-seo-evolve-snapshots",
        "name": "Search Snapshots",
        "description": "Raw observations, one row per import: the period, the date the data runs through, the totals, and the top queries and pages. Reports are written from these and nothing else.",
        "readLimit": 50,
        "fields": [
          {
            "slug": "title",
            "name": "Title",
            "type": "text",
            "required": true
          },
          {
            "slug": "source",
            "name": "Source",
            "type": "select",
            "required": false,
            "choices": [
              "search-console",
              "analytics",
              "manual"
            ]
          },
          {
            "slug": "period-start",
            "name": "Period start",
            "type": "date",
            "required": false
          },
          {
            "slug": "period-end",
            "name": "Period end",
            "type": "date",
            "required": false
          },
          {
            "slug": "data-through",
            "name": "Data through",
            "type": "date",
            "required": false
          },
          {
            "slug": "clicks",
            "name": "Clicks",
            "type": "number",
            "required": false
          },
          {
            "slug": "impressions",
            "name": "Impressions",
            "type": "number",
            "required": false
          },
          {
            "slug": "ctr",
            "name": "CTR",
            "type": "number",
            "required": false
          },
          {
            "slug": "average-position",
            "name": "Average position",
            "type": "number",
            "required": false
          },
          {
            "slug": "top-queries",
            "name": "Top queries",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "top-pages",
            "name": "Top pages",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "notes",
            "name": "Notes",
            "type": "longtext",
            "required": false
          }
        ]
      },
      {
        "key": "reports",
        "slug": "busa-seo-evolve-reports",
        "name": "Weekly Reports",
        "description": "One row per weekly cycle: what the numbers say, what last round's shipped work did, what the agent recommends, and what the human decided. The human feedback field is the raw material for Experience.",
        "readLimit": 50,
        "fields": [
          {
            "slug": "title",
            "name": "Title",
            "type": "text",
            "required": true
          },
          {
            "slug": "report-date",
            "name": "Report date",
            "type": "date",
            "required": false
          },
          {
            "slug": "snapshot",
            "name": "Snapshot",
            "type": "relation",
            "required": false,
            "options": {
              "targetBaseSlug": "busa-seo-evolve-snapshots"
            }
          },
          {
            "slug": "summary",
            "name": "Summary",
            "type": "markdown",
            "required": false
          },
          {
            "slug": "effect-review",
            "name": "Effect review",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "recommendations",
            "name": "Recommendations",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "human-feedback",
            "name": "Human feedback",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "status",
            "name": "Status",
            "type": "select",
            "required": false,
            "choices": [
              "draft",
              "sent",
              "decided"
            ]
          }
        ]
      },
      {
        "key": "issues",
        "slug": "busa-seo-evolve-issues",
        "name": "Issues",
        "description": "The work queue. One row per problem or opportunity, deduplicated by issue key: when the same problem shows up again, its occurrence count goes up instead of a new row appearing. Each row ends with what was shipped and what it did.",
        "readLimit": 50,
        "fields": [
          {
            "slug": "title",
            "name": "Title",
            "type": "text",
            "required": true
          },
          {
            "slug": "issue-key",
            "name": "Issue key",
            "type": "text",
            "required": false
          },
          {
            "slug": "issue-type",
            "name": "Type",
            "type": "select",
            "required": false,
            "choices": [
              "content-gap",
              "low-ctr",
              "ranking-drop",
              "refresh",
              "internal-links",
              "technical"
            ]
          },
          {
            "slug": "priority",
            "name": "Priority",
            "type": "select",
            "required": false,
            "choices": [
              "high",
              "medium",
              "low"
            ]
          },
          {
            "slug": "status",
            "name": "Status",
            "type": "select",
            "required": false,
            "choices": [
              "open",
              "approved",
              "shipped",
              "worked",
              "no-effect",
              "dropped"
            ]
          },
          {
            "slug": "target-url",
            "name": "Target URL",
            "type": "url",
            "required": false
          },
          {
            "slug": "target-query",
            "name": "Target query",
            "type": "text",
            "required": false
          },
          {
            "slug": "evidence",
            "name": "Evidence",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "recommended-action",
            "name": "Recommended action",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "source-report",
            "name": "Source report",
            "type": "relation",
            "required": false,
            "options": {
              "targetBaseSlug": "busa-seo-evolve-reports"
            }
          },
          {
            "slug": "keyword",
            "name": "Keyword",
            "type": "relation",
            "required": false,
            "options": {
              "targetBaseSlug": "busa-seo-evolve-keywords"
            }
          },
          {
            "slug": "first-seen",
            "name": "First seen",
            "type": "date",
            "required": false
          },
          {
            "slug": "last-seen",
            "name": "Last seen",
            "type": "date",
            "required": false
          },
          {
            "slug": "occurrence-count",
            "name": "Occurrences",
            "type": "number",
            "required": false
          },
          {
            "slug": "output-url",
            "name": "Output URL",
            "type": "url",
            "required": false
          },
          {
            "slug": "shipped-at",
            "name": "Shipped at",
            "type": "date",
            "required": false
          },
          {
            "slug": "result",
            "name": "Result",
            "type": "longtext",
            "required": false
          }
        ]
      },
      {
        "key": "experience",
        "slug": "busa-seo-evolve-experience",
        "name": "Experience",
        "description": "Lessons, one row per lesson: from the human's feedback on reports and from issues that worked or had no effect. Adopted rows are read before every weekly report and every draft; proven ones are promoted into the Editorial Standards doc or this skill.",
        "readLimit": 50,
        "fields": [
          {
            "slug": "title",
            "name": "Title",
            "type": "text",
            "required": true
          },
          {
            "slug": "type",
            "name": "Type",
            "type": "select",
            "required": false,
            "choices": [
              "editorial",
              "prioritization",
              "technical",
              "forbidden"
            ]
          },
          {
            "slug": "source-report",
            "name": "Source report",
            "type": "relation",
            "required": false,
            "options": {
              "targetBaseSlug": "busa-seo-evolve-reports"
            }
          },
          {
            "slug": "source-issue",
            "name": "Source issue",
            "type": "relation",
            "required": false,
            "options": {
              "targetBaseSlug": "busa-seo-evolve-issues"
            }
          },
          {
            "slug": "human-quote",
            "name": "Human quote",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "scope",
            "name": "Scope",
            "type": "text",
            "required": false
          },
          {
            "slug": "limits",
            "name": "Limits",
            "type": "longtext",
            "required": false
          },
          {
            "slug": "status",
            "name": "Status",
            "type": "select",
            "required": false,
            "choices": [
              "candidate",
              "adopted",
              "promoted",
              "retired"
            ]
          },
          {
            "slug": "last-verified",
            "name": "Last verified",
            "type": "date",
            "required": false
          }
        ]
      }
    ]
  },
  "permissions": {
    "read_procedures": [
      "nodes.list",
      "nodes.get",
      "records.list",
      "records.get",
      "records.count"
    ],
    "change_request_procedures": [],
    "readProcedures": [
      "nodes.list",
      "nodes.get",
      "records.list",
      "records.get",
      "records.count"
    ],
    "setupProcedures": [],
    "writeProcedures": []
  },
  "demoRecords": [
    {
      "id": "rep-w48",
      "baseKey": "reports",
      "fields": {
        "title": "Weekly SEO review · 2026-11-30",
        "report-date": "2026-11-30",
        "snapshot": [
          "snap-w48"
        ],
        "summary": "Clicks 547 (+7%). /blog/organize-meeting-notes now at position 8.6 and the top non-brand page.",
        "effect-review": "Project-notes title rewrite shipped 2026-11-24: too early, recheck after 2026-12-15. Weekly-review template internal links shipped 2026-11-03: CTR on that page went from 1.2% to 1.3%, no meaningful change.",
        "recommendations": "1. Add a worked example section to the meeting-notes guide (it is close to the top 5).\n2. 'Low CTR on /pricing' has now shown up for 3 weeks running — treat it as a priority.",
        "status": "sent"
      }
    },
    {
      "id": "iss-pricing-ctr",
      "baseKey": "issues",
      "fields": {
        "title": "Low CTR on the pricing page",
        "issue-key": "low-ctr:/pricing",
        "issue-type": "low-ctr",
        "priority": "high",
        "status": "open",
        "target-url": "https://northwind.example/pricing",
        "target-query": "northwind notes pricing",
        "evidence": "Position 2.3, CTR 11% where brand pricing queries usually see well over 30%. Snippet shows an old free-plan limit.",
        "recommended-action": "Update the meta description to the current plans; check the page for the stale limit.",
        "source-report": [
          "rep-w48"
        ],
        "first-seen": "2026-11-16",
        "last-seen": "2026-11-30",
        "occurrence-count": 3
      }
    },
    {
      "id": "kw-zettelkasten",
      "baseKey": "keywords",
      "fields": {
        "keyword": "zettelkasten for teams",
        "cluster": "note organisation",
        "intent": "informational",
        "decision": "proposed",
        "decision-note": "Agent: 380 impressions in the week ending 2026-11-29 at position 31 with no page targeting it; adjacent to the 'note organisation' goal.",
        "priority": "medium",
        "observed-position": 31,
        "observed-clicks": 1,
        "observed-at": "2026-11-29"
      }
    },
    {
      "id": "exp-links-dont-fix-weak-pages",
      "baseKey": "experience",
      "fields": {
        "title": "Internal links alone do not lift a page that does not answer the query",
        "type": "editorial",
        "source-issue": [
          "iss-weekly-review-links"
        ],
        "scope": "Internal-link issues",
        "limits": "Based on one page; check again before promoting.",
        "status": "candidate"
      }
    },
    {
      "id": "snap-w48",
      "baseKey": "snapshots",
      "fields": {
        "title": "Search Console · 2026-11-23 to 2026-11-29",
        "source": "search-console",
        "period-start": "2026-11-23",
        "period-end": "2026-11-29",
        "data-through": "2026-11-29",
        "clicks": 547,
        "impressions": 22910,
        "ctr": 0.0239,
        "average-position": 19.1,
        "top-queries": "northwind notes login · how to organize meeting notes · zettelkasten for teams",
        "top-pages": "/login · /blog/organize-meeting-notes · /blog/weekly-review-template",
        "notes": "Sample data for the template, not a real site."
      }
    }
  ],
  "demoJourney": [
    {
      "id": "goal-howto-answers",
      "baseKey": "goals",
      "fields": {
        "title": "Be the answer for 'how to organise notes' searches",
        "objective": "People searching how to organise meeting and project notes land on a page that actually answers it, and some of them try the app.",
        "measurement": "Weekly clicks from the 'note organisation' cluster in Search Console; sign-ups from those pages in analytics.",
        "baseline": "120 clicks/week (Search Console, week ending 2026-11-01)",
        "target-value": "300 clicks/week",
        "review-by": "2027-03-31",
        "status": "active"
      }
    },
    {
      "id": "goal-fix-ctr",
      "baseKey": "goals",
      "fields": {
        "title": "Stop losing clicks on pages that already rank",
        "objective": "Pages on page one with low click-through get titles and descriptions that match what people searched.",
        "measurement": "CTR of pages ranking in positions 1-10.",
        "baseline": "2.1% (week ending 2026-11-01)",
        "target-value": "3.5%",
        "review-by": "2027-01-31",
        "status": "active"
      }
    },
    {
      "id": "kw-organise-meeting-notes",
      "baseKey": "keywords",
      "fields": {
        "keyword": "how to organize meeting notes",
        "cluster": "note organisation",
        "intent": "informational",
        "decision": "targeting",
        "decision-note": "Our core use case and we have the most to say. Owner said: 'this is the one to win.'",
        "priority": "high",
        "target-url": "https://northwind.example/blog/organize-meeting-notes",
        "goal": [
          "goal-howto-answers"
        ],
        "baseline-position": 14.2,
        "observed-position": 8.6,
        "observed-clicks": 41,
        "observed-at": "2026-11-29"
      }
    },
    {
      "id": "kw-notes-template",
      "baseKey": "keywords",
      "fields": {
        "keyword": "project notes template",
        "cluster": "note organisation",
        "intent": "commercial",
        "decision": "targeting",
        "decision-note": "High intent; people want something to copy today.",
        "priority": "medium",
        "target-url": "https://northwind.example/templates/project-notes",
        "goal": [
          "goal-howto-answers"
        ],
        "baseline-position": 22,
        "observed-position": 18.4,
        "observed-clicks": 6,
        "observed-at": "2026-11-29"
      }
    },
    {
      "id": "kw-best-note-app",
      "baseKey": "keywords",
      "fields": {
        "keyword": "best note taking app",
        "cluster": "category",
        "intent": "commercial",
        "decision": "parked",
        "decision-note": "Owner: 'list-style roundups dominate this; not worth it until we have reviews to cite.'",
        "priority": "low",
        "observed-position": 48,
        "observed-clicks": 0,
        "observed-at": "2026-11-29"
      }
    },
    {
      "id": "kw-northwind-login",
      "baseKey": "keywords",
      "fields": {
        "keyword": "northwind notes login",
        "cluster": "brand",
        "intent": "navigational",
        "decision": "won",
        "priority": "low",
        "target-url": "https://northwind.example/login",
        "observed-position": 1.1,
        "observed-clicks": 210,
        "observed-at": "2026-11-29"
      }
    },
    {
      "id": "kw-zettelkasten",
      "baseKey": "keywords",
      "fields": {
        "keyword": "zettelkasten for teams",
        "cluster": "note organisation",
        "intent": "informational",
        "decision": "proposed",
        "decision-note": "Agent: 380 impressions in the week ending 2026-11-29 at position 31 with no page targeting it; adjacent to the 'note organisation' goal.",
        "priority": "medium",
        "observed-position": 31,
        "observed-clicks": 1,
        "observed-at": "2026-11-29"
      }
    },
    {
      "id": "snap-w47",
      "baseKey": "snapshots",
      "fields": {
        "title": "Search Console · 2026-11-16 to 2026-11-22",
        "source": "search-console",
        "period-start": "2026-11-16",
        "period-end": "2026-11-22",
        "data-through": "2026-11-22",
        "clicks": 512,
        "impressions": 21480,
        "ctr": 0.0238,
        "average-position": 19.7,
        "top-queries": "northwind notes login · how to organize meeting notes · project notes template",
        "top-pages": "/login · /blog/organize-meeting-notes · /templates/project-notes"
      }
    },
    {
      "id": "snap-w48",
      "baseKey": "snapshots",
      "fields": {
        "title": "Search Console · 2026-11-23 to 2026-11-29",
        "source": "search-console",
        "period-start": "2026-11-23",
        "period-end": "2026-11-29",
        "data-through": "2026-11-29",
        "clicks": 547,
        "impressions": 22910,
        "ctr": 0.0239,
        "average-position": 19.1,
        "top-queries": "northwind notes login · how to organize meeting notes · zettelkasten for teams",
        "top-pages": "/login · /blog/organize-meeting-notes · /blog/weekly-review-template",
        "notes": "Sample data for the template, not a real site."
      }
    },
    {
      "id": "rep-w47",
      "baseKey": "reports",
      "fields": {
        "title": "Weekly SEO review · 2026-11-23",
        "report-date": "2026-11-23",
        "snapshot": [
          "snap-w47"
        ],
        "summary": "Clicks 512 (+4% on the previous week), CTR flat at 2.4%. The meeting-notes guide moved from position 14 to 11 after the refresh.",
        "effect-review": "Nothing shipped long enough ago to judge yet.",
        "recommendations": "1. Rewrite the title of /templates/project-notes (position 6, CTR 0.9%).\n2. Write a page for 'zettelkasten for teams'.",
        "human-feedback": "Do the title. Hold the zettelkasten page — I want one strong guide before we spread out. And don't write titles that promise 'the best' anything.",
        "status": "decided"
      }
    },
    {
      "id": "rep-w48",
      "baseKey": "reports",
      "fields": {
        "title": "Weekly SEO review · 2026-11-30",
        "report-date": "2026-11-30",
        "snapshot": [
          "snap-w48"
        ],
        "summary": "Clicks 547 (+7%). /blog/organize-meeting-notes now at position 8.6 and the top non-brand page.",
        "effect-review": "Project-notes title rewrite shipped 2026-11-24: too early, recheck after 2026-12-15. Weekly-review template internal links shipped 2026-11-03: CTR on that page went from 1.2% to 1.3%, no meaningful change.",
        "recommendations": "1. Add a worked example section to the meeting-notes guide (it is close to the top 5).\n2. 'Low CTR on /pricing' has now shown up for 3 weeks running — treat it as a priority.",
        "status": "sent"
      }
    },
    {
      "id": "iss-project-notes-title",
      "baseKey": "issues",
      "fields": {
        "title": "Rewrite the title of the project notes template page",
        "issue-key": "low-ctr:/templates/project-notes",
        "issue-type": "low-ctr",
        "priority": "high",
        "status": "shipped",
        "target-url": "https://northwind.example/templates/project-notes",
        "target-query": "project notes template",
        "evidence": "Position 6.1, 1,840 impressions, CTR 0.9% (week ending 2026-11-22).",
        "recommended-action": "Lead the title with 'Project notes template' and say it is free to copy.",
        "source-report": [
          "rep-w47"
        ],
        "keyword": [
          "kw-notes-template"
        ],
        "first-seen": "2026-11-23",
        "last-seen": "2026-11-23",
        "occurrence-count": 1,
        "output-url": "https://northwind.example/templates/project-notes",
        "shipped-at": "2026-11-24"
      }
    },
    {
      "id": "iss-weekly-review-links",
      "baseKey": "issues",
      "fields": {
        "title": "Link the weekly review template from the three most-read guides",
        "issue-key": "internal-links:/blog/weekly-review-template",
        "issue-type": "internal-links",
        "priority": "medium",
        "status": "no-effect",
        "target-url": "https://northwind.example/blog/weekly-review-template",
        "evidence": "Page had no internal links pointing at it.",
        "recommended-action": "Add one contextual link from each of the three guides.",
        "first-seen": "2026-10-27",
        "last-seen": "2026-10-27",
        "occurrence-count": 1,
        "shipped-at": "2026-11-03",
        "result": "CTR 1.2% → 1.3% and position 24 → 23 over four weeks. No meaningful change; the page itself does not answer the query well."
      }
    },
    {
      "id": "iss-pricing-ctr",
      "baseKey": "issues",
      "fields": {
        "title": "Low CTR on the pricing page",
        "issue-key": "low-ctr:/pricing",
        "issue-type": "low-ctr",
        "priority": "high",
        "status": "open",
        "target-url": "https://northwind.example/pricing",
        "target-query": "northwind notes pricing",
        "evidence": "Position 2.3, CTR 11% where brand pricing queries usually see well over 30%. Snippet shows an old free-plan limit.",
        "recommended-action": "Update the meta description to the current plans; check the page for the stale limit.",
        "source-report": [
          "rep-w48"
        ],
        "first-seen": "2026-11-16",
        "last-seen": "2026-11-30",
        "occurrence-count": 3
      }
    },
    {
      "id": "iss-zettelkasten-page",
      "baseKey": "issues",
      "fields": {
        "title": "Write a guide for 'zettelkasten for teams'",
        "issue-key": "content-gap:zettelkasten for teams",
        "issue-type": "content-gap",
        "priority": "medium",
        "status": "dropped",
        "target-query": "zettelkasten for teams",
        "evidence": "380 impressions at position 31, no page targets it.",
        "source-report": [
          "rep-w47"
        ],
        "keyword": [
          "kw-zettelkasten"
        ],
        "first-seen": "2026-11-23",
        "last-seen": "2026-11-23",
        "occurrence-count": 1,
        "result": "Held by the owner on 2026-11-23: one strong guide first."
      }
    },
    {
      "id": "exp-no-best-titles",
      "baseKey": "experience",
      "fields": {
        "title": "Titles never promise 'the best' anything",
        "type": "forbidden",
        "source-report": [
          "rep-w47"
        ],
        "human-quote": "Don't write titles that promise 'the best' anything.",
        "scope": "All titles and meta descriptions",
        "status": "adopted",
        "last-verified": "2026-11-30"
      }
    },
    {
      "id": "exp-depth-before-breadth",
      "baseKey": "experience",
      "fields": {
        "title": "Strengthen the leading guide before opening a new topic",
        "type": "prioritization",
        "source-report": [
          "rep-w47"
        ],
        "source-issue": [
          "iss-zettelkasten-page"
        ],
        "human-quote": "I want one strong guide before we spread out.",
        "scope": "Choosing between a new article and improving an existing one in the same cluster",
        "limits": "Does not apply when the new topic has its own clear goal.",
        "status": "adopted",
        "last-verified": "2026-11-30"
      }
    },
    {
      "id": "exp-links-dont-fix-weak-pages",
      "baseKey": "experience",
      "fields": {
        "title": "Internal links alone do not lift a page that does not answer the query",
        "type": "editorial",
        "source-issue": [
          "iss-weekly-review-links"
        ],
        "scope": "Internal-link issues",
        "limits": "Based on one page; check again before promoting.",
        "status": "candidate"
      }
    }
  ]
};
