ALTER TABLE subscriptions ADD COLUMN pause_message TEXT NULL, ADD COLUMN banner_message TEXT NULL;
ALTER TABLE assets        ADD COLUMN pause_message TEXT NULL, ADD COLUMN banner_message TEXT NULL;
ALTER TABLE subscriptions ADD COLUMN reminder_days INT NULL;
ALTER TABLE assets        ADD COLUMN reminder_days INT NULL;
ALTER TABLE subscriptions ADD COLUMN pause_title VARCHAR(255) NULL;
ALTER TABLE assets        ADD COLUMN pause_title VARCHAR(255) NULL;
ALTER TABLE subscriptions ADD COLUMN banner_button VARCHAR(60) NULL;
ALTER TABLE assets        ADD COLUMN banner_button VARCHAR(60) NULL;
