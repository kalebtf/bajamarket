# Supabase Setup Guide for BajaMarket

This guide will help you set up the Supabase backend for BajaMarket.

## Step 1: Run the Database Schema

1. **Go to your Supabase Dashboard**
   - Navigate to [https://supabase.com/dashboard](https://supabase.com/dashboard)
   - Select your project: `oyvseupziuiwhyflqykw`

2. **Open the SQL Editor**
   - Click on "SQL Editor" in the left sidebar
   - Click "New Query"

3. **Copy and Execute the Schema**
   - Open the file `supabase/schema.sql` in this project
   - Copy the ENTIRE contents
   - Paste into the SQL Editor
   - Click "Run" or press Ctrl/Cmd + Enter

4. **Verify the Setup**
   - Go to "Table Editor" in the left sidebar
   - You should see the following tables:
     - `users`
     - `listings`
     - `listing_images`
     - `favorites`
     - `reports`
     - `messages`

## Step 2: Verify Storage Bucket

1. **Go to Storage**
   - Click on "Storage" in the left sidebar

2. **Check for listing-images bucket**
   - You should see a bucket called `listing-images`
   - It should be marked as "Public"
   - If it doesn't exist, the schema should have created it automatically

## Step 3: Configure Google OAuth (Optional)

If you want to enable Google OAuth login:

1. **Go to Authentication**
   - Click on "Authentication" → "Providers" in the left sidebar

2. **Enable Google Provider**
   - Find "Google" in the list
   - Click to enable it
   - You'll need to provide:
     - **Google Client ID** (from Google Cloud Console)
     - **Google Client Secret** (from Google Cloud Console)

3. **Add Authorized Redirect URLs**
   - In Google Cloud Console, add these redirect URLs:
     - `https://oyvseupziuiwhyflqykw.supabase.co/auth/v1/callback`
     - `http://localhost:3000/auth/callback` (for local development)
     - Your production domain (e.g., `https://yourdomain.com/auth/callback`)

## Step 4: Verify Row Level Security

The schema automatically sets up Row Level Security (RLS) policies. To verify:

1. **Go to Authentication → Policies**
   - Check that each table has policies enabled
   - You should see policies like:
     - "Users can view all profiles"
     - "Users can update own profile"
     - "Anyone can view available listings"
     - etc.

## Step 5: Test the Setup

### Create a Test User

1. Go to Authentication → Users
2. Click "Add User"
3. Enter email and password
4. User should be automatically added to the `users` table via trigger

### Test the Storage

1. Go to Storage → listing-images
2. Try uploading a test image manually
3. Verify it's accessible via the public URL

## Troubleshooting

### If tables are not created:
- Make sure you copied the ENTIRE schema.sql file
- Check for error messages in the SQL Editor
- Try running the SQL in smaller chunks if needed

### If Google OAuth is not working:
- Verify the Client ID and Secret are correct
- Check that redirect URLs are properly configured
- Make sure the Google OAuth consent screen is configured

### If image uploads fail:
- Verify the `listing-images` bucket exists and is public
- Check Storage policies are correctly set
- Ensure the bucket has the correct CORS settings

### If RLS policies block access:
- Verify users are properly authenticated
- Check that the user ID in auth.users matches the ID in public.users
- Review policy definitions in the SQL Editor

## Next Steps

After completing these steps:

1. ✅ Start the development server: `yarn dev`
2. ✅ Visit `http://localhost:3000`
3. ✅ Try creating an account
4. ✅ Create a test listing with images
5. ✅ Test all features

## Production Deployment

When deploying to production (Vercel):

1. Add environment variables in Vercel dashboard
2. Update Supabase Auth URLs:
   - Go to Authentication → URL Configuration
   - Add your Vercel domain to "Redirect URLs"
   - Format: `https://your-domain.vercel.app/auth/callback`

3. Update CORS settings if needed for your production domain

---

**Important**: Keep your Supabase credentials secure and never commit them to version control!
