-- A plan choice made before it became a request (2026-12-13) is waiting where no admin looks.
-- Give each one the approval request it should have had.
INSERT INTO org_requests (id, org_id, kind, plan_id, message, created_by)
SELECT 'rq_' || substr(md5(s.org_id || clock_timestamp()::text), 1, 12), s.org_id, 'plan_change', s.plan_id, '', 'Chosen earlier'
  FROM subscriptions s
 WHERE s.status = 'pending' AND s.plan_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM org_requests r WHERE r.org_id = s.org_id AND r.kind = 'plan_change' AND r.status = 'open');
