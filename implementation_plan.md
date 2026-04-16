# CivicFlow Platform Enhancements Plan

This plan outlines the implementation of several advanced features to improve efficiency, accountability, and citizen engagement in the CivicFlow platform.

## User Review Required

> [!IMPORTANT]
> **Database Migrations**: This plan requires schema changes in Supabase. I will provide the SQL scripts, but they must be executed in the Supabase Dashboard SQL Editor by the user.
> **Admin View**: I will be creating a new `admin` route under the `(authority)` group.

## Proposed Changes

---

### Phase 1: Database Schema & Backend Core Logic

#### [MODIFY] [main.py](file:///d:/Civicflow/backend/main.py)
- **Smart Duplicate Merging**: Update `create_issue` to check for active duplicates within 30m of the same category.
- **Support Logic**: Update the `issues` table to support a `supporters` UUID array and `upvote_count`.
- **Resolution Data**: Add fields for `resolution_photo_url`, `resolution_lat`, and `resolution_lng`.
- **Escalation Logic**: Add `is_escalated` and `priority_level` updates.

#### [NEW] [schema_updates.sql](file:///d:/Civicflow/backend/schema_updates.sql) [NEW]
- SQL script to add:
  - `supporters` column (uuid[]) to `issues`.
  - `resolution_photo_url` (text), `resolution_lat` (float), `resolution_lng` (float) to `issues`.
  - `is_escalated` (boolean) and `priority_level` (text) to `issues`.
  - `profile_points` (int) to `users` table.
  - PostgreSQL trigger for the 48-hour escalation.

---

### Phase 2: Truth Audit & Authority Dashboard

#### [MODIFY] [dashboard/page.tsx](file:///d:/Civicflow/frontend/src/app/(authority)/dashboard/page.tsx)
- **Hard-Lock Resolution**: 
  - Wrap the "Resolved" status change in a guard.
  - Implement a Modal/Form for uploading a "Resolution Photo".
  - Disable the "Mark as Resolved" button until the photo is uploaded and verified.
  - Display GPS mismatch warnings if the photo coordinates are > 50m from the source.

#### [NEW] [admin/page.tsx](file:///d:/Civicflow/frontend/src/app/(authority)/admin/page.tsx) [NEW]
- Create a dedicated Admin View for senior management.
- Add a highlighted "Escalated Issues" tab.
- Display issues with `is_escalated: true`.

---

### Phase 3: Citizen Jury & Gamification

#### [MODIFY] [(citizen)/page.tsx](file:///d:/Civicflow/frontend/src/app/(citizen)/page.tsx)
- **Leaderboard**: Add a "Top Neighborhood Heroes" section to the home page.
- Fetch and display users with the highest `profile_points`.

#### [MODIFY] [(citizen)/report/page.tsx](file:///d:/Civicflow/frontend/src/app/(citizen)/report/page.tsx)
- **Verify Nearby**: Add a section to show recently 'Resolved' tickets within 500m.
- Add 'Confirm Fix' and 'Still Broken' buttons.
- Implement logic to re-open tickets if 3 users click 'Still Broken'.

---

### Phase 4: Gamification & Point Logic

#### [MODIFY] [backend/main.py](file:///d:/Civicflow/backend/main.py)
- Add endpoints for:
  - `POST /issues/{id}/verify` (Confirm Fix / Still Broken).
  - `GET /leaderboard` (Fetch top users).
- Logic to reward points:
  - +10 for verified reports.
  - +20 for Jury confirmations.

## Open Questions

- **User Authentication**: Does the system currently have a way to identify the current citizen user? The `IssueCreate` model doesn't currently include a `user_id`. I'll assume we can use a mock user ID or add it to the request.
- **GPS Extraction**: For the resolution photo GPS check, I'll implement frontend extraction using `exif-js` or similar for immediate feedback.

---

## Verification Plan

### Automated Tests
- Test duplicate merging by submitting two reports with same category and same coordinates.
- Test resolution lock by attempting to set status to "Resolved" without a photo.
- Test escalation trigger (simulated by manually setting `created_at` back in time).

### Manual Verification
- Verify the "Hard-Lock" UX in the Authority Dashboard.
- Verify the "Citizen Jury" section appears for resolved issues.
- Verify point updates in the database/leaderboard.
