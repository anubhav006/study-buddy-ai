-- Create the private "documents" storage bucket that the app uploads to.
-- The earlier migration created RLS policies for this bucket but never created
-- the bucket itself, causing "Bucket not found" errors on upload.
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;
