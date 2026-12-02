-- Migration v7: Add face_to_face meeting option to investor_notes.note_type
USE `sunamshop_fundraising`;

ALTER TABLE `investor_notes`
  MODIFY COLUMN `note_type` ENUM('note', 'call', 'face_to_face', 'callback') NOT NULL DEFAULT 'note';
