-- Expand child profile age range to the app's supported 4–17 years.
ALTER TABLE children DROP CONSTRAINT IF EXISTS children_age_check;
ALTER TABLE children ADD CONSTRAINT children_age_check CHECK (age BETWEEN 4 AND 17);
