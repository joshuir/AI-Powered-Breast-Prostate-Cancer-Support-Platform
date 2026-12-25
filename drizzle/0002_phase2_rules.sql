-- One confirmed appointment per clinician per start time, even if two people book at the same moment.
CREATE UNIQUE INDEX appt_no_double_booking ON appointments (practitioner_id, starts_at) WHERE status = 'CONFIRMED';
--> statement-breakpoint
-- A patient cannot hold two confirmed appointments that start at the same time.
CREATE UNIQUE INDEX appt_patient_once ON appointments (patient_id, starts_at) WHERE status = 'CONFIRMED';
--> statement-breakpoint
ALTER TABLE appointments ADD CONSTRAINT appt_times CHECK (ends_at > starts_at);
--> statement-breakpoint
ALTER TABLE availability ADD CONSTRAINT availability_times CHECK (weekday BETWEEN 0 AND 6 AND start_min >= 0 AND end_min <= 1440 AND end_min > start_min AND slot_min BETWEEN 10 AND 120);
--> statement-breakpoint
ALTER TABLE documents ADD CONSTRAINT documents_size CHECK (size > 0 AND size <= 4194304);
