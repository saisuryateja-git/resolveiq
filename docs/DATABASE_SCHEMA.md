# ResolveIQ Database Schema

Version: 1.0 (2026-12-16)
Database: PostgreSQL 14+
ORM: SQLAlchemy 2.0
Migrations: Alembic (`backend/alembic`)

All primary keys are UUID (`uuid4`). All tables have `created_at` and `updated_at` timestamps (UTC, timezone-aware in PostgreSQL). Enumerations are stored as validated `VARCHAR` values with `CHECK` constraints (`native_enum=False`) so values are portable and changes are simple migrations.

## Entity relationship overview

```
users 1───* complaints 1───0..1 ai_analyses
                 │
                 │ *───0..1 incidents 1───* assignments
                 │               │
                 └───────────────┘ (complaints.incident_id)
                 
users 1───* status_history (changed_by_id)
users 1───* incidents (created_by_id, approved_by_id)
users 1───* assignments (assigned_by_id, assigned_to_user_id)
complaints 1───* duplicate_matches (complaint_id, duplicate_of_id)
```

A complaint and an incident are separate entities. One incident can group many original complaints. Complaints are never merged or deleted automatically.

## Tables

### `users`
| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `email` | VARCHAR(255) | NOT NULL, UNIQUE, stored lowercase |
| `full_name` | VARCHAR(120) | NOT NULL |
| `hashed_password` | VARCHAR(255) | NOT NULL (bcrypt) |
| `role` | VARCHAR(32) | NOT NULL, enum `role`, index |
| `is_active` | BOOLEAN | NOT NULL, default true |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

### `complaints`
| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `title` | VARCHAR(150) | NOT NULL |
| `description` | TEXT | NOT NULL |
| `location` | VARCHAR(200) | NOT NULL |
| `status` | VARCHAR(32) | NOT NULL, enum `complaint_status`, default `submitted`, index |
| `ai_status` | VARCHAR(32) | NOT NULL, enum `ai_status`, default `pending`, index |
| `submitted_by_id` | UUID | NOT NULL, FK `users.id` ON DELETE RESTRICT, index |
| `incident_id` | UUID | NULL, FK `incidents.id` ON DELETE SET NULL, index |
| `created_at` | TIMESTAMPTZ | NOT NULL, index |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

Category, priority, and department are **not** stored on `complaints`; they live in `ai_analyses` to avoid duplication.
`ai_status` is the analysis lifecycle state; `status` is the complaint workflow state.

### `ai_analyses`
One row per complaint (unique FK). Stores only validated AI output.
| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `complaint_id` | UUID | NOT NULL, UNIQUE, FK `complaints.id` ON DELETE CASCADE |
| `category` | VARCHAR(32) | NOT NULL, enum `category`, index |
| `subcategory` | VARCHAR(64) | NOT NULL |
| `priority` | VARCHAR(32) | NOT NULL, enum `priority`, index |
| `department` | VARCHAR(32) | NOT NULL, enum `department`, index |
| `summary` | VARCHAR(1000) | NOT NULL |
| `affected_people` | INTEGER | NULL, CHECK >= 0 |
| `duration` | VARCHAR(64) | NULL |
| `recommended_actions` | JSONB | NOT NULL, default `[]` |
| `confidence` | FLOAT | NOT NULL, CHECK 0 <= confidence <= 1 |
| `reasoning` | TEXT | NOT NULL, default `''` |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

### `incidents`
| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `title` | VARCHAR(150) | NOT NULL |
| `description` | TEXT | NOT NULL |
| `category` | VARCHAR(32) | NOT NULL, enum `category`, default `other` |
| `priority` | VARCHAR(32) | NOT NULL, enum `priority`, index |
| `department` | VARCHAR(32) | NOT NULL, enum `department`, index |
| `status` | VARCHAR(32) | NOT NULL, enum `incident_status`, default `open`, index |
| `created_by_id` | UUID | NOT NULL, FK `users.id` ON DELETE RESTRICT |
| `approved_by_id` | UUID | NULL, FK `users.id` ON DELETE RESTRICT |
| `resolved_at` | TIMESTAMPTZ | NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL, index |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

### `assignments`
| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `incident_id` | UUID | NOT NULL, FK `incidents.id` ON DELETE CASCADE, index |
| `assignee_name` | VARCHAR(120) | NOT NULL |
| `assignee_contact` | VARCHAR(200) | NULL |
| `assigned_to_user_id` | UUID | NULL, FK `users.id` ON DELETE SET NULL |
| `department` | VARCHAR(32) | NOT NULL, enum `department`, index |
| `notes` | TEXT | NULL |
| `status` | VARCHAR(32) | NOT NULL, enum `assignment_status`, default `assigned`, index |
| `assigned_by_id` | UUID | NOT NULL, FK `users.id` ON DELETE RESTRICT |
| `completed_at` | TIMESTAMPTZ | NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

### `status_history`
Audit trail for complaint and incident status changes. Exactly one of `complaint_id` or `incident_id` is set (CHECK constraint).
| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `complaint_id` | UUID | NULL, FK `complaints.id` ON DELETE CASCADE, index |
| `incident_id` | UUID | NULL, FK `incidents.id` ON DELETE CASCADE, index |
| `from_status` | VARCHAR(32) | NULL |
| `to_status` | VARCHAR(32) | NOT NULL |
| `changed_by_id` | UUID | NULL, FK `users.id` ON DELETE RESTRICT |
| `note` | VARCHAR(500) | NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL, index |

### `duplicate_matches`
Potential duplicates from the AI engine, reviewed by admins.
| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `complaint_id` | UUID | NOT NULL, FK `complaints.id` ON DELETE CASCADE, index |
| `duplicate_of_id` | UUID | NOT NULL, FK `complaints.id` ON DELETE CASCADE, index |
| `similarity` | FLOAT | NOT NULL, CHECK 0 <= similarity <= 1 |
| `status` | VARCHAR(32) | NOT NULL, enum `duplicate_match_status`, default `pending` |
| `reviewed_by_id` | UUID | NULL, FK `users.id` ON DELETE SET NULL |
| `reviewed_at` | TIMESTAMPTZ | NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL |

Constraints: UNIQUE (`complaint_id`, `duplicate_of_id`), CHECK (`complaint_id` <> `duplicate_of_id`).

## Deletion policy

| Action | Effect |
|---|---|
| Delete a complaint | Allowed by rules in API contract. Cascades: its `ai_analyses`, `status_history`, and `duplicate_matches`. |
| Delete a user | Not exposed through the API. FK RESTRICT protects history. |
| Delete an incident | Not exposed through the API. `complaints.incident_id` would be set NULL; assignments and incident history cascade. |
| AI failure | Never deletes data. Sets `complaints.ai_status='failed'`. |

## Indexes (beyond PKs and unique constraints)

- `users.role`
- `complaints.status`, `complaints.ai_status`, `complaints.submitted_by_id`, `complaints.incident_id`, `complaints.created_at`
- `ai_analyses.category`, `ai_analyses.priority`, `ai_analyses.department`
- `incidents.status`, `incidents.priority`, `incidents.department`, `incidents.created_at`
- `assignments.incident_id`, `assignments.status`, `assignments.department`
- `status_history.complaint_id`, `status_history.incident_id`, `status_history.created_at`
- `duplicate_matches.complaint_id`, `duplicate_matches.duplicate_of_id`
