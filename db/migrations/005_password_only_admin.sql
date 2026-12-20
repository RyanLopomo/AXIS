-- Owner-requested removal of authenticator codes. Keep applied migration history intact.
ALTER TABLE administrators ALTER COLUMN totp_secret DROP NOT NULL;
UPDATE administrators SET totp_secret=NULL,last_totp_counter=-1;
UPDATE sessions SET revoked_at=now() WHERE revoked_at IS NULL;
INSERT INTO audit_logs(id,administrator_id,action,resource,detail)
VALUES(gen_random_uuid(),NULL,'auth.policy_changed','administrator','{"authentication":"password","reason":"owner_request"}'::jsonb);
