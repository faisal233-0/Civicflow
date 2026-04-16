-- CivicFlow Schema Updates
-- Run these in your Supabase SQL Editor

-- 1. Update Issues Table
ALTER TABLE public.issues DROP COLUMN IF EXISTS supporters; -- Recreating to change type
ALTER TABLE public.issues ADD COLUMN IF NOT EXISTS supporters TEXT[] DEFAULT '{}';
ALTER TABLE public.issues ADD COLUMN IF NOT EXISTS upvote_count INTEGER DEFAULT 0;
ALTER TABLE public.issues ADD COLUMN IF NOT EXISTS resolution_photo_url TEXT;
ALTER TABLE public.issues ADD COLUMN IF NOT EXISTS resolution_lat DOUBLE PRECISION;
ALTER TABLE public.issues ADD COLUMN IF NOT EXISTS resolution_lng DOUBLE PRECISION;
ALTER TABLE public.issues ADD COLUMN IF NOT EXISTS is_escalated BOOLEAN DEFAULT FALSE;
ALTER TABLE public.issues ADD COLUMN IF NOT EXISTS priority_level TEXT DEFAULT 'Normal';

-- 1.1 Location Sync Trigger
CREATE OR REPLACE FUNCTION public.update_issue_location()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.lat IS NOT NULL AND NEW.lng IS NOT NULL THEN
    NEW.location := ST_SetSRID(ST_MakePoint(NEW.lng, NEW.lat), 4326)::geography;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_location ON public.issues;
CREATE TRIGGER trigger_update_location
BEFORE INSERT OR UPDATE OF lat, lng ON public.issues
FOR EACH ROW EXECUTE FUNCTION public.update_issue_location();

-- 2. Create Profiles Table (Gamification)
-- Note: Requires Supabase Auth to be enabled
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT,
  username TEXT UNIQUE,
  profile_points INTEGER DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- 3. Create Jury Verifications Table
CREATE TABLE IF NOT EXISTS public.jury_verifications (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  issue_id uuid REFERENCES public.issues(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id),
  verification_status TEXT CHECK (verification_status IN ('Confirmed', 'Broken')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(issue_id, user_id)
);

-- 4. Re-open Logic Trigger
CREATE OR REPLACE FUNCTION public.handle_jury_reopen()
RETURNS TRIGGER AS $$
DECLARE
  broken_count INTEGER;
BEGIN
  IF NEW.verification_status = 'Broken' THEN
    SELECT COUNT(*) INTO broken_count 
    FROM public.jury_verifications 
    WHERE issue_id = NEW.issue_id AND verification_status = 'Broken';
    
    IF broken_count >= 3 THEN
      UPDATE public.issues 
      SET status = 'Logged', 
          is_escalated = TRUE, 
          priority_level = 'Emergency' 
      WHERE id = NEW.issue_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_jury_reopen ON public.jury_verifications;
CREATE TRIGGER trigger_jury_reopen
AFTER INSERT OR UPDATE ON public.jury_verifications
FOR EACH ROW EXECUTE FUNCTION public.handle_jury_reopen();

-- 5. Automated Escalation Function
CREATE OR REPLACE FUNCTION public.check_escalated_issues()
RETURNS void AS $$
BEGIN
  UPDATE public.issues
  SET priority_level = 'Emergency',
      is_escalated = TRUE
  WHERE status = 'Logged'
    AND created_at < NOW() - INTERVAL '48 hours'
    AND is_escalated = FALSE;
END;
$$ LANGUAGE plpgsql;

-- 6. Trigger to check escalation on any update (backup for live updates)
CREATE OR REPLACE FUNCTION public.trigger_check_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'Logged' AND NEW.created_at < NOW() - INTERVAL '48 hours' THEN
    NEW.priority_level := 'Emergency';
    NEW.is_escalated := TRUE;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_escalation_check ON public.issues;
CREATE TRIGGER trigger_escalation_check
BEFORE UPDATE ON public.issues
FOR EACH ROW EXECUTE FUNCTION public.trigger_check_escalation();

-- NOTE: To run periodically, enable pg_cron in Supabase and run:
-- SELECT cron.schedule('check-escalations', '0 * * * *', 'SELECT public.check_escalated_issues()');
