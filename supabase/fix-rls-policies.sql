-- IMPORTANT: Run this SQL to fix RLS policies for reading listings
-- This allows anyone to view listings (essential for a marketplace)

-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can view available listings" ON public.listings;
DROP POLICY IF EXISTS "Anyone can view listing images" ON public.listing_images;
DROP POLICY IF EXISTS "Users can view all profiles" ON public.users;

-- Recreate policies with correct permissions

-- Listings: Allow public read access
CREATE POLICY "Public can view all listings" ON public.listings
  FOR SELECT USING (true);

-- Listing images: Allow public read access  
CREATE POLICY "Public can view all listing images" ON public.listing_images
  FOR SELECT USING (true);

-- Users: Allow public read access
CREATE POLICY "Public can view all user profiles" ON public.users
  FOR SELECT USING (true);

-- Verify policies are working
SELECT tablename, policyname, permissive, roles, cmd, qual 
FROM pg_policies 
WHERE schemaname = 'public' 
AND tablename IN ('listings', 'listing_images', 'users');
