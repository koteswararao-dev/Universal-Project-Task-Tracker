# Universal Project Task Tracker — API Documentation

Base URL: `http://localhost:5000/api`  
Auth: `Authorization: Bearer <accessToken>`

All JSON responses follow:

```json
{
  "success": true,
  "message": "Success",
  "data": {}
}
```

Paginated list responses include:

```json
{
  "pagination": { "total": 100, "page": 1, "limit": 20, "totalPages": 5 }
}
```

---

## Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/login` | No | Login (`email`, `password`, `rememberMe?`) |
| POST | `/auth/refresh-token` | No | Rotate tokens (`refreshToken`) |
| POST | `/auth/logout` | Yes | Revoke refresh token |
| POST | `/auth/forgot-password` | No | Request reset email |
| POST | `/auth/reset-password` | No | Reset with token |
| POST | `/auth/change-password` | Yes | Change own password |
| GET | `/auth/me` | Yes | Current user + permissions |

### Login example

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@upttracker.com",
  "password": "Admin@123",
  "rememberMe": true
}
```

---

## Projects

| Method | Endpoint | Permission | Description |
|--------|----------|------------|-------------|
| GET | `/projects` | Auth | List (scoped by role) |
| GET | `/projects/:id` | Auth | Project detail + workflow + members |
| POST | `/projects` | Super Admin | Create project |
| PUT | `/projects/:id` | `projects.update` | Update |
| POST | `/projects/:id/activate` | Super Admin | Activate |
| POST | `/projects/:id/deactivate` | Super Admin | Deactivate |
| DELETE | `/projects/:id` | Super Admin | Soft delete |
| POST | `/projects/:id/users` | `project_users.add` | Add member |
| DELETE | `/projects/:id/users/:userId` | `project_users.add` | Remove member |

### Create project body

```json
{
  "name": "Acme Portal",
  "description": "Client delivery tracker",
  "client_name": "Acme Corp",
  "start_date": "2026-07-01",
  "end_date": "2026-12-31",
  "status": "active",
  "color_theme": "#1565c0",
  "project_admin_id": 2
}
```

---

## Tasks

| Method | Endpoint | Permission | Description |
|--------|----------|------------|-------------|
| GET | `/tasks` | Auth | List + filters |
| GET | `/tasks/:id` | Auth | Full detail |
| POST | `/tasks` | `tasks.create` | Create |
| PUT | `/tasks/:id` | `tasks.edit` | Update / assign / status |
| DELETE | `/tasks/:id` | `tasks.delete` | Soft delete |
| POST | `/tasks/bulk/update` | `tasks.bulk` | Bulk edit |
| POST | `/tasks/bulk/delete` | `tasks.bulk` | Bulk delete |
| POST | `/tasks/:id/clone` | `tasks.create` | Clone |
| POST | `/tasks/:id/archive` | `tasks.edit` | Archive |
| POST | `/tasks/:id/favorite` | Auth | Toggle favorite |
| POST | `/tasks/:id/comments` | `comments.create` | Add comment |
| POST | `/tasks/:id/checklists` | Auth | Add checklist item |
| PATCH | `/tasks/checklists/:itemId` | Auth | Toggle checklist |
| POST | `/tasks/:id/dependencies` | `tasks.edit` | Add dependency |
| POST | `/tasks/:id/watch` | Auth | Watch task |

### Query filters

`project_id`, `status_id`, `priority`, `assigned_to`, `module`, `sprint`, `keyword`, `due_from`, `due_to`, `created_from`, `created_to`, `overdue`, `archived`, `page`, `limit`, `sortBy`, `sortOrder`

---

## CSV Import

| Method | Endpoint | Permission | Description |
|--------|----------|------------|-------------|
| GET | `/csv/mappable-fields` | Auth | Field catalog |
| POST | `/csv/upload` | Super Admin | Upload CSV (`multipart`: `file`, `project_id`) |
| POST | `/csv/projects/:projectId/upload` | `csv.upload` | Project Admin upload |
| POST | `/csv/:id/map` | `csv.upload` | Save column mapping |
| POST | `/csv/:id/validate` | `csv.upload` | Validate rows |
| POST | `/csv/:id/import` | `csv.upload` | Execute bulk import |
| GET | `/csv/:id` | Auth | Import status |
| GET | `/csv/projects/:projectId` | `csv.upload` | List imports |

### Mapping body

```json
{
  "column_mapping": {
    "title": "Task Name",
    "priority": "Priority",
    "due_date": "Due Date",
    "status": "Status",
    "module": "Module",
    "assignee": "Assignee",
    "description": "Description"
  }
}
```

---

## Users & Roles

| Method | Endpoint | Permission |
|--------|----------|------------|
| GET | `/users` | `users.manage` |
| POST | `/users` | `users.manage` |
| PUT | `/users/:id` | `users.manage` |
| POST | `/users/:id/reset-password` | `users.reset_password` |
| GET | `/users/roles/list` | `roles.manage` |
| GET | `/users/permissions/list` | Super Admin |

---

## Dashboard & Analytics

| Method | Endpoint | Permission |
|--------|----------|------------|
| GET | `/dashboard?project_id=` | `dashboard.view` |

Returns `cards` (totals) and `charts` (status pie, priority, monthly progress, user performance, completion trend).

---

## Reports & Export

| Method | Endpoint | Permission |
|--------|----------|------------|
| GET | `/reports/projects/:projectId` | `analytics.view` |
| GET | `/reports/users/:userId` | `analytics.view` |
| GET | `/reports/tasks` | `analytics.view` |
| GET | `/reports/export/csv` | `reports.export` |
| GET | `/reports/export/excel` | `reports.export` |
| GET | `/reports/export/pdf` | `reports.export` |

---

## Notifications

| Method | Endpoint |
|--------|----------|
| GET | `/notifications` |
| GET | `/notifications/unread-count` |
| PATCH | `/notifications/:id/read` |
| POST | `/notifications/read-all` |

---

## Settings & Audit

| Method | Endpoint | Permission |
|--------|----------|------------|
| GET | `/settings/public` | No |
| GET | `/settings` | Auth |
| PUT | `/settings` | Super Admin |
| GET | `/audit-logs` | `audit.view` |

---

## Attachments

| Method | Endpoint | Permission |
|--------|----------|------------|
| POST | `/attachments` | `attachments.upload` |

`multipart/form-data`: `file`, optional `task_id`, `project_id`

---

## Status Codes

| Code | Meaning |
|------|---------|
| 200 | OK |
| 201 | Created |
| 400 | Bad request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not found |
| 422 | Validation error |
| 429 | Rate limited |
| 500 | Server error |
