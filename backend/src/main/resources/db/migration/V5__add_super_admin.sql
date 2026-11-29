-- Super admins manage admins; nobody manages a super admin through the API.
ALTER TABLE users ADD COLUMN super_admin boolean NOT NULL DEFAULT false;
