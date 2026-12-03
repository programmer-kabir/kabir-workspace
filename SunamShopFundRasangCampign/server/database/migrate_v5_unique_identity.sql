-- Migration v5: Enforce strict uniqueness of phone and non-empty nid_number across ALL investor statuses.
-- Note: Verify there are no duplicate phones or non-empty NIDs in `investors` before running.

ALTER TABLE `investors`
  MODIFY COLUMN `active_nid` VARCHAR(20) GENERATED ALWAYS AS (
    CASE WHEN `nid_number` <> '' THEN `nid_number` ELSE NULL END
  ) STORED,
  MODIFY COLUMN `active_phone` VARCHAR(15) GENERATED ALWAYS AS (
    CASE WHEN `phone` <> '' THEN `phone` ELSE NULL END
  ) STORED;
