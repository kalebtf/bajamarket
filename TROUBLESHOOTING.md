# 🐛 BajaMarket Troubleshooting Guide

## Issue: Listings Not Loading

If you're seeing "No hay publicaciones disponibles" or "Publicación no encontrada", this is likely due to **Row Level Security (RLS) policies** blocking reads.

### 🔧 Quick Fix

**You MUST run this SQL in Supabase to fix the issue:**

1. Go to [Supabase Dashboard](https://supabase.com/dashboard) → SQL Editor
2. Copy the contents of `/app/supabase/fix-rls-policies.sql`
3. Run the SQL
4. This will allow public read access to listings (essential for a marketplace)

### What This Fixes:

- ✅ Listings will appear on the home page
- ✅ Listing detail pages will load correctly  
- ✅ All users can browse listings (as expected in a marketplace)
- ✅ Only authenticated users can create/edit their own listings

---

## Issue: "Publicación no encontrada" After Creating Listing

**Status: FIXED** ✅

- Now redirects to home page after creating a listing
- Home page will show your newly created listing
- Console logs added for better debugging

---

## How to Debug Further

### Check Browser Console

1. Open browser DevTools (F12)
2. Go to Console tab
3. Look for messages like:
   - `Fetching listings from Supabase...`
   - `Listings data:` (should show array of listings)
   - `Listings error:` (should be null if working)

### Check Supabase Dashboard

1. Go to Table Editor → `listings` table
2. Verify your listings are actually created
3. Check the `status` column is `disponible`

### Check RLS Policies

1. Go to Authentication → Policies
2. Find the `listings` table
3. Verify you have a policy: "Public can view all listings" with SELECT permission

---

## Common Errors and Solutions

### Error: "Row Level Security policy violation"
**Solution:** Run `/app/supabase/fix-rls-policies.sql`

### Error: "listings does not exist"  
**Solution:** Run the main schema `/app/supabase/schema.sql`

### Error: "relation listing_images does not exist"
**Solution:** Run the main schema `/app/supabase/schema.sql`

### Listings created but not showing
**Causes:**
1. RLS policies blocking reads → Run fix-rls-policies.sql
2. Listings have status other than 'disponible'
3. Browser cache → Hard refresh (Ctrl+Shift+R)

---

## Testing Checklist

After running the fix SQL:

1. ✅ Create a listing with photos
2. ✅ See confirmation: "¡Publicación creada exitosamente!"
3. ✅ Redirected to home page
4. ✅ Your listing appears on home page
5. ✅ Click on your listing → Detail page loads
6. ✅ Can see all details, photos, price

---

## Need More Help?

Check the browser console for detailed error messages. The app now logs:
- When fetching listings
- What data is returned
- Any errors from Supabase

This will help identify the exact issue.
