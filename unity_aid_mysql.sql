-- ============================================================
-- UNITY AID - Full MySQL Schema (for updated server.js)
-- Safe to re-run: existing tables and records are not dropped.
-- ============================================================

-- If not already selected:
-- USE `unity_aid`;

SET SQL_MODE
= "NO_AUTO_VALUE_ON_ZERO";
SET time_zone
= "+00:00";
START TRANSACTION;

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
 /*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
 /*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
 /*!40101 SET NAMES utf8mb4 */;

-- ============================================================
-- USERS
-- ============================================================

CREATE TABLE IF NOT EXISTS `users`
(
  `user_id`        varchar
(64)  NOT NULL,
  `name`           varchar
(120) NOT NULL,
  `email`          varchar
(191) NOT NULL,
  `password_hash`  varchar
(255) NOT NULL,
  `role`           varchar
(32)  NOT NULL DEFAULT 'User', -- User | Volunteer | Worker | NGO | Donor | Admin
  `phone`          varchar
(32)  DEFAULT NULL,
  `skills`         text         DEFAULT NULL,
  `availability`   varchar
(100) DEFAULT NULL,
  `profile_image`  varchar
(255) DEFAULT NULL,
  `latitude`       decimal
(10,8) DEFAULT NULL,
  `longitude`      decimal
(11,8) DEFAULT NULL,
  `is_verified`    tinyint
(1)   NOT NULL DEFAULT 0,
  `approval_status` varchar
(16) NOT NULL DEFAULT 'Approved', -- Pending | Approved | Rejected | Suspended
  `joined_date`    timestamp    NOT NULL DEFAULT current_timestamp
(),
  `created_at`     timestamp    NOT NULL DEFAULT current_timestamp
(),
  PRIMARY KEY
(`user_id`),
  UNIQUE KEY `idx_users_email`
(`email`),
  KEY `idx_users_role`
(`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `pilot_settings`
(
  `setting_id` tinyint NOT NULL,
  `max_members` smallint unsigned NOT NULL DEFAULT 50,
  `max_pending_applications` smallint unsigned NOT NULL DEFAULT 50,
  PRIMARY KEY (`setting_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO `pilot_settings` (`setting_id`, `max_members`, `max_pending_applications`)
VALUES (1, 50, 50);


-- ============================================================
-- EMERGENCY REQUESTS
-- ============================================================

CREATE TABLE IF NOT EXISTS `emergency_request`
(
  `req_id`        varchar
(64)  NOT NULL,
  `user_id`       varchar
(64)  NOT NULL,
  `category`      varchar
(100) NOT NULL,
  `description`   text         NOT NULL,
  `location_text` varchar
(255) DEFAULT NULL,
  `req_lat`       decimal
(10,8) DEFAULT NULL,
  `req_lng`       decimal
(11,8) DEFAULT NULL,
  `urgency_level` varchar
(32)  DEFAULT NULL, -- Critical | High | Medium | Low
  `status`        varchar
(32)  NOT NULL DEFAULT 'Pending', -- Pending | Assigned | Resolved | Cancelled
  `volunteer_id`  varchar
(64)  DEFAULT NULL,
  `contact_number` varchar
(32)  DEFAULT NULL,
  `share_contact` tinyint
(1)   NOT NULL DEFAULT 0,
  `image_url`     text         DEFAULT NULL,
  `show_in_previous_works` tinyint
(1)   NOT NULL DEFAULT 0,
  `previous_work_summary` text DEFAULT NULL,
  `created_at`    timestamp    NOT NULL DEFAULT current_timestamp
(),
  `assigned_at`   timestamp    NULL DEFAULT NULL,
  `resolved_at`   timestamp    NULL DEFAULT NULL,
  PRIMARY KEY
(`req_id`),
  KEY `idx_req_user`
(`user_id`),
  KEY `idx_req_volunteer`
(`volunteer_id`),
  KEY `idx_req_status`
(`status`),
  KEY `idx_req_created_at`
(`created_at`),
  CONSTRAINT `fk_req_user`
    FOREIGN KEY
(`user_id`) REFERENCES `users`
(`user_id`) ON
DELETE CASCADE,
  CONSTRAINT `fk_req_volunteer`
    FOREIGN KEY
(`volunteer_id`) REFERENCES `users`
(`user_id`) ON
DELETE
SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ============================================================
-- COMMUNITY JOBS
-- ============================================================

CREATE TABLE IF NOT EXISTS `community_job`
(
  `job_id`           varchar
(64)  NOT NULL,
  `poster_id`        varchar
(64)  NOT NULL,
  `title`            varchar
(255) NOT NULL,
  `description`      text         NOT NULL,
  `category`         varchar
(100) NOT NULL,
  `value_amount`     varchar
(100) DEFAULT NULL,
  `location_text`    varchar
(255) DEFAULT NULL,
  `job_lat`          decimal
(10,8) DEFAULT NULL,
  `job_lng`          decimal
(11,8) DEFAULT NULL,
  `duration_estimate` varchar
(100) DEFAULT NULL,
  `status`           varchar
(32)  NOT NULL DEFAULT 'Open', -- Open | Assigned | Completed | Cancelled
  `worker_id`        varchar
(64)  DEFAULT NULL,
  `image_url`        text         DEFAULT NULL,
  `show_in_previous_works` tinyint
(1)  NOT NULL DEFAULT 0,
  `previous_work_summary` text DEFAULT NULL,
  `posted_at`        timestamp    NOT NULL DEFAULT current_timestamp
(),
  `assigned_at`      timestamp    NULL DEFAULT NULL,
  `completed_at`     timestamp    NULL DEFAULT NULL,
  PRIMARY KEY
(`job_id`),
  KEY `idx_job_poster`
(`poster_id`),
  KEY `idx_job_worker`
(`worker_id`),
  KEY `idx_job_status`
(`status`),
  KEY `idx_job_posted_at`
(`posted_at`),
  CONSTRAINT `fk_job_poster`
    FOREIGN KEY
(`poster_id`) REFERENCES `users`
(`user_id`) ON
DELETE CASCADE,
  CONSTRAINT `fk_job_worker`
    FOREIGN KEY
(`worker_id`) REFERENCES `users`
(`user_id`) ON
DELETE
SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ============================================================
-- EMERGENCY & COMMUNITY RESOURCES
-- ============================================================

CREATE TABLE IF NOT EXISTS `emergency_resource`
(
  `resource_id`      varchar
(64)  NOT NULL,
  `name`             varchar
(200) NOT NULL,
  `type`             varchar
(100) NOT NULL, -- Hospital, Shelter, Police, Fire, NGO, etc.
  `hotline`          varchar
(64)  DEFAULT NULL,
  `address`          varchar
(255) DEFAULT NULL,
  `latitude`         decimal
(10,8) DEFAULT NULL,
  `longitude`        decimal
(11,8) DEFAULT NULL,
  `contact_person`   varchar
(120) DEFAULT NULL,
  `additional_phone` varchar
(64)  DEFAULT NULL,
  `status`           varchar
(32)  NOT NULL DEFAULT 'Available',
  `operating_hours`  varchar
(255) DEFAULT NULL,
  `notes`            text         DEFAULT NULL,
  `created_at`       timestamp    NOT NULL DEFAULT current_timestamp
(),
  PRIMARY KEY
(`resource_id`),
  KEY `idx_res_type`
(`type`),
  KEY `idx_res_status`
(`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ============================================================
-- VOLUNTEER APPLICATIONS
-- ============================================================

CREATE TABLE IF NOT EXISTS `volunteer_application`
(
  `app_id`       varchar
(64)  NOT NULL,
  `user_id`      varchar
(64)  NOT NULL,
  `desired_role` varchar
(100) DEFAULT NULL,
  `contact_name` varchar
(120) DEFAULT NULL,
  `organization_name` varchar
(200) DEFAULT NULL,
  `location_text` varchar
(255) DEFAULT NULL,
  `skills`       text         DEFAULT NULL,
  `availability` varchar
(100) DEFAULT NULL,
  `experience`   text         DEFAULT NULL,
  `motivation`   text         DEFAULT NULL,
  `consent_at`   timestamp    NULL DEFAULT NULL,
  `document_url` text         DEFAULT NULL,
  `status`       varchar
(32)  NOT NULL DEFAULT 'Pending', -- Pending | Approved | Rejected
  `review_note`  text         DEFAULT NULL,
  `reviewer_id`  varchar
(64)  DEFAULT NULL,
  `created_at`   timestamp    NOT NULL DEFAULT current_timestamp
(),
  `reviewed_at`  timestamp    NULL DEFAULT NULL,
  PRIMARY KEY
(`app_id`),
  KEY `idx_app_user`
(`user_id`),
  KEY `idx_app_status`
(`status`),
  KEY `idx_app_created_at`
(`created_at`),
  KEY `idx_app_reviewer`
(`reviewer_id`),
  CONSTRAINT `fk_app_user`
    FOREIGN KEY
(`user_id`) REFERENCES `users`
(`user_id`) ON
DELETE CASCADE,
  CONSTRAINT `fk_app_reviewer`
    FOREIGN KEY
(`reviewer_id`) REFERENCES `users`
(`user_id`) ON
DELETE
SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ============================================================
-- FEEDBACK (simple)
-- used by POST /api/feedback
-- ============================================================

CREATE TABLE IF NOT EXISTS `feedback`
(
  `feedback_id`  varchar
(64)  NOT NULL,
  `requestor_id` varchar
(64)  DEFAULT NULL,
  `message`      text         NOT NULL,
  `rating`       int
(11)      DEFAULT NULL,
  `created_at`   timestamp    NOT NULL DEFAULT current_timestamp
(),
  PRIMARY KEY
(`feedback_id`),
  KEY `idx_feedback_requestor`
(`requestor_id`),
  KEY `idx_feedback_rating`
(`rating`),
  KEY `idx_feedback_created_at`
(`created_at`),
  CONSTRAINT `fk_feedback_requestor`
    FOREIGN KEY
(`requestor_id`) REFERENCES `users`
(`user_id`) ON
DELETE
SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ============================================================
-- USER SETTINGS
-- used by GET/PUT /api/user/settings
-- ============================================================

CREATE TABLE IF NOT EXISTS `user_settings`
(
  `user_id`      varchar
(64) NOT NULL,
  `show_on_map`  tinyint
(1)  NOT NULL DEFAULT 0,
  `notify_email` tinyint
(1)  NOT NULL DEFAULT 0,
  `notify_push`  tinyint
(1)  NOT NULL DEFAULT 1,
  `theme`        varchar
(20) NOT NULL DEFAULT 'dark', -- dark | light | system
  `updated_at`   timestamp   NOT NULL DEFAULT current_timestamp
(),
  PRIMARY KEY
(`user_id`),
  CONSTRAINT `fk_settings_user`
    FOREIGN KEY
(`user_id`) REFERENCES `users`
(`user_id`) ON
DELETE CASCADE
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ============================================================
-- NOTIFICATIONS
-- used by /api/notifications* and createNotification helper
-- ============================================================

CREATE TABLE IF NOT EXISTS `notifications`
(
  `id`         int
(11)      NOT NULL AUTO_INCREMENT,
  `user_id`    varchar
(64)  NOT NULL,
  `title`      varchar
(255) NOT NULL,
  `body`       text         DEFAULT NULL,
  `read`       tinyint
(1)   NOT NULL DEFAULT 0,
  `created_at` timestamp    NOT NULL DEFAULT current_timestamp
(),
  PRIMARY KEY
(`id`),
  KEY `idx_notif_user`
(`user_id`),
  KEY `idx_notif_read`
(`read`),
  KEY `idx_notif_created`
(`created_at`),
  CONSTRAINT `fk_notifications_user`
    FOREIGN KEY
(`user_id`) REFERENCES `users`
(`user_id`) ON
DELETE CASCADE
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ============================================================
-- CHAT CONVERSATIONS
-- used by /api/chat/conversations
-- ============================================================

CREATE TABLE IF NOT EXISTS `chat_conversations`
(
  `chat_id`      varchar
(64)  NOT NULL,
  `participant1` varchar
(64)  NOT NULL,
  `participant2` varchar
(64)  NOT NULL,
  `title`        varchar
(255) DEFAULT NULL,
  `created_at`   timestamp    NOT NULL DEFAULT current_timestamp
(),
  `updated_at`   timestamp    NOT NULL DEFAULT current_timestamp
()
                 ON
UPDATE current_timestamp(),
  PRIMARY KEY
(`chat_id`),
  KEY `idx_chat_participants`
(`participant1`,`participant2`),
  KEY `idx_chat_updated`
(`updated_at`),
  CONSTRAINT `fk_chat_p1`
    FOREIGN KEY
(`participant1`) REFERENCES `users`
(`user_id`) ON
DELETE CASCADE,
  CONSTRAINT `fk_chat_p2`
    FOREIGN KEY
(`participant2`) REFERENCES `users`
(`user_id`) ON
DELETE CASCADE
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ============================================================
-- CHAT MESSAGES
-- used by /api/chat/:chatId/messages
-- ============================================================

CREATE TABLE IF NOT EXISTS `chat_messages`
(
  `message_id` varchar
(64) NOT NULL,
  `chat_id`    varchar
(64) NOT NULL,
  `sender_id`  varchar
(64) NOT NULL,
  `receiver_id` varchar
(64) NOT NULL,
  `text`       text        NOT NULL,
  `read`       tinyint
(1)  NOT NULL DEFAULT 0,
  `created_at` timestamp   NOT NULL DEFAULT current_timestamp
(),
  PRIMARY KEY
(`message_id`),
  KEY `idx_msg_chat`
(`chat_id`),
  KEY `idx_msg_created`
(`created_at`),
  CONSTRAINT `fk_msg_chat`
    FOREIGN KEY
(`chat_id`) REFERENCES `chat_conversations`
(`chat_id`) ON
DELETE CASCADE,
  CONSTRAINT `fk_msg_sender`
    FOREIGN KEY
(`sender_id`) REFERENCES `users`
(`user_id`) ON
DELETE CASCADE,
  CONSTRAINT `fk_msg_receiver`
    FOREIGN KEY
(`receiver_id`) REFERENCES `users`
(`user_id`) ON
DELETE CASCADE
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ============================================================
-- SYSTEM LOGS (optional – used by some admin UIs)
-- ============================================================

CREATE TABLE IF NOT EXISTS `system_logs`
(
  `log_id`    int
(11)      NOT NULL AUTO_INCREMENT,
  `user_id`   varchar
(64)  DEFAULT NULL,
  `action`    varchar
(255) NOT NULL,
  `details`   text         DEFAULT NULL,
  `created_at` timestamp   NOT NULL DEFAULT current_timestamp
(),
  PRIMARY KEY
(`log_id`),
  KEY `idx_logs_user`
(`user_id`),
  KEY `idx_logs_created`
(`created_at`),
  CONSTRAINT `fk_logs_user`
    FOREIGN KEY
(`user_id`) REFERENCES `users`
(`user_id`) ON
DELETE
SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- REQUEST STATUS HISTORY
-- ============================================================
CREATE TABLE IF NOT EXISTS `request_updates`
(
  `update_id` varchar(64) NOT NULL,
  `req_id` varchar(64) NOT NULL,
  `actor_id` varchar(64) DEFAULT NULL,
  `status` varchar(32) NOT NULL,
  `note` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`update_id`),
  KEY `idx_request_updates_req_created` (`req_id`, `created_at`),
  CONSTRAINT `fk_request_updates_request`
    FOREIGN KEY (`req_id`) REFERENCES `emergency_request` (`req_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_request_updates_actor`
    FOREIGN KEY (`actor_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `community_job_updates`
(
  `update_id` varchar(64) NOT NULL,
  `job_id` varchar(64) NOT NULL,
  `actor_id` varchar(64) DEFAULT NULL,
  `status` varchar(32) NOT NULL,
  `note` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`update_id`),
  KEY `idx_job_updates_job_created` (`job_id`, `created_at`),
  CONSTRAINT `fk_job_updates_job`
    FOREIGN KEY (`job_id`) REFERENCES `community_job` (`job_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_job_updates_actor`
    FOREIGN KEY (`actor_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- USER BLOCKS
-- ============================================================
CREATE TABLE IF NOT EXISTS `blocked_users`
(
  `user_id` varchar(64) NOT NULL,
  `blocked_user_id` varchar(64) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`user_id`, `blocked_user_id`),
  KEY `idx_blocked_user` (`blocked_user_id`),
  CONSTRAINT `fk_block_owner`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_block_target`
    FOREIGN KEY (`blocked_user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- MODERATION REPORTS
-- ============================================================
CREATE TABLE IF NOT EXISTS `moderation_reports`
(
  `report_id` varchar(64) NOT NULL,
  `reporter_id` varchar(64) NOT NULL,
  `target_type` varchar(16) NOT NULL,
  `target_id` varchar(64) NOT NULL,
  `reason` varchar(64) NOT NULL,
  `details` varchar(1000) DEFAULT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'Pending',
  `reviewer_id` varchar(64) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `reviewed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`report_id`),
  KEY `idx_reports_status_created` (`status`, `created_at`),
  CONSTRAINT `fk_reporter_user`
    FOREIGN KEY (`reporter_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_report_reviewer`
    FOREIGN KEY (`reviewer_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Upgrade existing installations without deleting data.
SET @has_approval_status = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'approval_status'
);
SET @upgrade_approval_status = IF(
  @has_approval_status = 0,
  'ALTER TABLE users ADD COLUMN approval_status VARCHAR(16) NOT NULL DEFAULT ''Approved''',
  'SELECT 1'
);
PREPARE upgrade_approval_status FROM @upgrade_approval_status;
EXECUTE upgrade_approval_status;
DEALLOCATE PREPARE upgrade_approval_status;

SET @has_contact_number = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'emergency_request'
    AND COLUMN_NAME = 'contact_number'
);
SET @upgrade_contact_number = IF(
  @has_contact_number = 0,
  'ALTER TABLE emergency_request ADD COLUMN contact_number VARCHAR(32) DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_contact_number FROM @upgrade_contact_number;
EXECUTE upgrade_contact_number;
DEALLOCATE PREPARE upgrade_contact_number;

SET @has_share_contact = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'emergency_request'
    AND COLUMN_NAME = 'share_contact'
);
SET @upgrade_share_contact = IF(
  @has_share_contact = 0,
  'ALTER TABLE emergency_request ADD COLUMN share_contact TINYINT(1) NOT NULL DEFAULT 0',
  'SELECT 1'
);
PREPARE upgrade_share_contact FROM @upgrade_share_contact;
EXECUTE upgrade_share_contact;
DEALLOCATE PREPARE upgrade_share_contact;

SET @has_job_lat = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'community_job'
    AND COLUMN_NAME = 'job_lat'
);
SET @upgrade_job_lat = IF(
  @has_job_lat = 0,
  'ALTER TABLE community_job ADD COLUMN job_lat DECIMAL(10,8) DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_job_lat FROM @upgrade_job_lat;
EXECUTE upgrade_job_lat;
DEALLOCATE PREPARE upgrade_job_lat;

SET @has_job_lng = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'community_job'
    AND COLUMN_NAME = 'job_lng'
);
SET @upgrade_job_lng = IF(
  @has_job_lng = 0,
  'ALTER TABLE community_job ADD COLUMN job_lng DECIMAL(11,8) DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_job_lng FROM @upgrade_job_lng;
EXECUTE upgrade_job_lng;
DEALLOCATE PREPARE upgrade_job_lng;

SET @has_job_duration = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'community_job'
    AND COLUMN_NAME = 'duration_estimate'
);
SET @upgrade_job_duration = IF(
  @has_job_duration = 0,
  'ALTER TABLE community_job ADD COLUMN duration_estimate VARCHAR(100) DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_job_duration FROM @upgrade_job_duration;
EXECUTE upgrade_job_duration;
DEALLOCATE PREPARE upgrade_job_duration;

SET @has_job_assigned_at = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'community_job'
    AND COLUMN_NAME = 'assigned_at'
);
SET @upgrade_job_assigned_at = IF(
  @has_job_assigned_at = 0,
  'ALTER TABLE community_job ADD COLUMN assigned_at TIMESTAMP NULL DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_job_assigned_at FROM @upgrade_job_assigned_at;
EXECUTE upgrade_job_assigned_at;
DEALLOCATE PREPARE upgrade_job_assigned_at;

SET @has_job_completed_at = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'community_job'
    AND COLUMN_NAME = 'completed_at'
);
SET @upgrade_job_completed_at = IF(
  @has_job_completed_at = 0,
  'ALTER TABLE community_job ADD COLUMN completed_at TIMESTAMP NULL DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_job_completed_at FROM @upgrade_job_completed_at;
EXECUTE upgrade_job_completed_at;
DEALLOCATE PREPARE upgrade_job_completed_at;

SET @has_request_previous_work_consent = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'emergency_request'
    AND COLUMN_NAME = 'show_in_previous_works'
);
SET @upgrade_request_previous_work_consent = IF(
  @has_request_previous_work_consent = 0,
  'ALTER TABLE emergency_request ADD COLUMN show_in_previous_works TINYINT(1) NOT NULL DEFAULT 0',
  'SELECT 1'
);
PREPARE upgrade_request_previous_work_consent FROM @upgrade_request_previous_work_consent;
EXECUTE upgrade_request_previous_work_consent;
DEALLOCATE PREPARE upgrade_request_previous_work_consent;

SET @has_job_previous_work_consent = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'community_job'
    AND COLUMN_NAME = 'show_in_previous_works'
);
SET @upgrade_job_previous_work_consent = IF(
  @has_job_previous_work_consent = 0,
  'ALTER TABLE community_job ADD COLUMN show_in_previous_works TINYINT(1) NOT NULL DEFAULT 0',
  'SELECT 1'
);
PREPARE upgrade_job_previous_work_consent FROM @upgrade_job_previous_work_consent;
EXECUTE upgrade_job_previous_work_consent;
DEALLOCATE PREPARE upgrade_job_previous_work_consent;

SET @has_request_previous_work_summary = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'emergency_request'
    AND COLUMN_NAME = 'previous_work_summary'
);
SET @upgrade_request_previous_work_summary = IF(
  @has_request_previous_work_summary = 0,
  'ALTER TABLE emergency_request ADD COLUMN previous_work_summary TEXT DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_request_previous_work_summary FROM @upgrade_request_previous_work_summary;
EXECUTE upgrade_request_previous_work_summary;
DEALLOCATE PREPARE upgrade_request_previous_work_summary;

SET @has_job_previous_work_summary = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'community_job'
    AND COLUMN_NAME = 'previous_work_summary'
);
SET @upgrade_job_previous_work_summary = IF(
  @has_job_previous_work_summary = 0,
  'ALTER TABLE community_job ADD COLUMN previous_work_summary TEXT DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_job_previous_work_summary FROM @upgrade_job_previous_work_summary;
EXECUTE upgrade_job_previous_work_summary;
DEALLOCATE PREPARE upgrade_job_previous_work_summary;

SET @has_volunteer_contact_name = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'volunteer_application'
    AND COLUMN_NAME = 'contact_name'
);
SET @upgrade_volunteer_contact_name = IF(
  @has_volunteer_contact_name = 0,
  'ALTER TABLE volunteer_application ADD COLUMN contact_name VARCHAR(120) DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_volunteer_contact_name FROM @upgrade_volunteer_contact_name;
EXECUTE upgrade_volunteer_contact_name;
DEALLOCATE PREPARE upgrade_volunteer_contact_name;

SET @has_volunteer_organization_name = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'volunteer_application'
    AND COLUMN_NAME = 'organization_name'
);
SET @upgrade_volunteer_organization_name = IF(
  @has_volunteer_organization_name = 0,
  'ALTER TABLE volunteer_application ADD COLUMN organization_name VARCHAR(200) DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_volunteer_organization_name FROM @upgrade_volunteer_organization_name;
EXECUTE upgrade_volunteer_organization_name;
DEALLOCATE PREPARE upgrade_volunteer_organization_name;

SET @has_volunteer_location = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'volunteer_application'
    AND COLUMN_NAME = 'location_text'
);
SET @upgrade_volunteer_location = IF(
  @has_volunteer_location = 0,
  'ALTER TABLE volunteer_application ADD COLUMN location_text VARCHAR(255) DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_volunteer_location FROM @upgrade_volunteer_location;
EXECUTE upgrade_volunteer_location;
DEALLOCATE PREPARE upgrade_volunteer_location;

SET @has_volunteer_experience = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'volunteer_application'
    AND COLUMN_NAME = 'experience'
);
SET @upgrade_volunteer_experience = IF(
  @has_volunteer_experience = 0,
  'ALTER TABLE volunteer_application ADD COLUMN experience TEXT DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_volunteer_experience FROM @upgrade_volunteer_experience;
EXECUTE upgrade_volunteer_experience;
DEALLOCATE PREPARE upgrade_volunteer_experience;

SET @has_volunteer_motivation = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'volunteer_application'
    AND COLUMN_NAME = 'motivation'
);
SET @upgrade_volunteer_motivation = IF(
  @has_volunteer_motivation = 0,
  'ALTER TABLE volunteer_application ADD COLUMN motivation TEXT DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_volunteer_motivation FROM @upgrade_volunteer_motivation;
EXECUTE upgrade_volunteer_motivation;
DEALLOCATE PREPARE upgrade_volunteer_motivation;

SET @has_volunteer_consent_at = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'volunteer_application'
    AND COLUMN_NAME = 'consent_at'
);
SET @upgrade_volunteer_consent_at = IF(
  @has_volunteer_consent_at = 0,
  'ALTER TABLE volunteer_application ADD COLUMN consent_at TIMESTAMP NULL DEFAULT NULL',
  'SELECT 1'
);
PREPARE upgrade_volunteer_consent_at FROM @upgrade_volunteer_consent_at;
EXECUTE upgrade_volunteer_consent_at;
DEALLOCATE PREPARE upgrade_volunteer_consent_at;

COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
 /*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
 /*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
