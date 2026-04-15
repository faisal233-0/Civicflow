-- SQL Script for creating the PostGIS distance query function
-- Please copy and run this in your Supabase Dashboard -> SQL Editor

CREATE OR REPLACE FUNCTION get_nearby_issues(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_meters DOUBLE PRECISION
) RETURNS SETOF issues LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT *
  FROM issues
  WHERE status != 'Resolved'
  AND ST_DWithin(
    location,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    p_radius_meters
  )
  ORDER BY created_at DESC;
END;
$$;
