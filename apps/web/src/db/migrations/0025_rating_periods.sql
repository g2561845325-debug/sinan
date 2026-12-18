-- Apply the same weighting to directory, company page, annual and monthly rankings.
CREATE OR REPLACE VIEW company_rating_samples AS
  SELECT company_id, stars::numeric AS score, dimensions, updated_at AS submitted_at FROM company_ratings
  UNION ALL
  SELECT r.company_id, r.direction_score / 2, r.rating_dimensions, r.created_at FROM reviews r
  WHERE r.deleted_at IS NULL AND r.status IN ('visible', 'limited_visible')
    AND NOT EXISTS (SELECT 1 FROM company_ratings s WHERE s.company_id = r.company_id AND s.user_id = r.author_user_id);
