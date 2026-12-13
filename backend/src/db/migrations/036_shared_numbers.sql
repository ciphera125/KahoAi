-- One number may be in several organizations; each still holds it once. The one that added
-- it first answers its incoming calls (models/PhoneNumber.js).
ALTER TABLE phone_numbers DROP CONSTRAINT phone_numbers_number_key;
ALTER TABLE phone_numbers ADD CONSTRAINT phone_numbers_org_number_key UNIQUE (org_id, number);
