# Quick Fix: Vercel Deployment Blocked by Cron Job

## Problem
Vercel deployments not triggering or blocked after adding `vercel.json` with cron configuration.

**Error Message:**
> "Hobby accounts are limited to daily cron jobs. This cron expression (*/15 * * * *) would run more than once per day. Upgrade to the Pro plan to unlock all Cron Jobs features on Vercel."

---

## Immediate Solution (5 minutes)

### Step 1: Remove vercel.json
```bash
# If you have vercel.json in your repo, delete it
rm vercel.json

# Commit and push
git add .
git commit -m "Remove vercel.json to fix deployment blocking"
git push
```

✅ **Result:** Vercel should immediately start a new deployment

---

### Step 2: Set Up External Cron (cron-job.org)

**Why:** This replaces Vercel Cron and works perfectly with free Hobby plan.

1. **Sign Up:**
   - Go to https://cron-job.org
   - Create free account (no credit card needed)
   - Verify email

2. **Create Cron Job:**
   - Click "Create Cronjob"
   - Fill in details:

| Field | Value |
|-------|-------|
| **Title** | `Hidalgo BAzar Email Notifications` |
| **URL** | `https://your-app.vercel.app/api/notifications/check-unread` |
| **Schedule** | Select "Every 15 minutes" |

3. **Add Authentication:**
   - Click "Headers" tab
   - Add header:
     - **Name:** `Authorization`
     - **Value:** `Bearer YOUR_CRON_SECRET` (from your `.env` file)

4. **Enable Notifications:**
   - Check "Notify me on failure"
   - Enter your email

5. **Save**

6. **Test:**
   - Click "Run Job" button
   - Check execution log
   - Should see "200 OK"

✅ **Done!** Your email notifications will now run every 15 minutes via cron-job.org

---

## Verification Checklist

- [ ] `vercel.json` deleted from repo
- [ ] Git commit pushed
- [ ] Vercel deployment succeeded (check Vercel dashboard)
- [ ] cron-job.org account created
- [ ] Cron job configured with correct URL
- [ ] Authorization header added with correct `CRON_SECRET`
- [ ] Test run succeeded (200 OK)
- [ ] Failure notifications enabled

---

## Alternative: GitHub Actions

If you prefer keeping cron config in your repo (without blocking Vercel):

**Create `.github/workflows/email-notifications.yml`:**

```yaml
name: Email Notifications

on:
  schedule:
    - cron: '*/15 * * * *'
  workflow_dispatch:

jobs:
  notify:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Notifications
        run: |
          curl -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" \
               https://your-app.vercel.app/api/notifications/check-unread
```

**Then:**
1. Go to GitHub repo → Settings → Secrets → Actions
2. Add secret: `CRON_SECRET` with your value
3. Push the workflow file
4. Check Actions tab to verify it's running

---

## Why This Happened

**Vercel Plan Limitations:**

| Plan | Cron Support | Cost |
|------|--------------|------|
| **Hobby (Free)** | Once per day only | $0 |
| **Pro** | Any frequency | $20/month |

Your `*/15 * * * *` (every 15 minutes) violated Hobby plan limits, causing Vercel to block deployments.

**Solution:** Use external cron service (free, no limitations)

---

## Benefits of External Cron

✅ **Works with Vercel Free Plan**  
✅ **No deployment blocking**  
✅ **Better reliability** (dedicated cron infrastructure)  
✅ **Better monitoring** (execution logs, failure alerts)  
✅ **No code changes needed**  
✅ **Completely free** (cron-job.org, GitHub Actions)  

---

## Troubleshooting

### Issue: Cron job returns 401 Unauthorized

**Check:**
- `Authorization` header is set in cron-job.org
- Value is `Bearer YOUR_CRON_SECRET` (note the space after "Bearer")
- `CRON_SECRET` in your Vercel environment variables matches

**Test locally:**
```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" \
     http://localhost:3000/api/notifications/check-unread
```

### Issue: Cron job returns 503 Service Unavailable

**Possible causes:**
1. `RESEND_API_KEY` not set in Vercel environment variables
2. Resend API key is invalid

**Check:**
- Go to Vercel → Your Project → Settings → Environment Variables
- Verify `RESEND_API_KEY` exists and is correct
- Redeploy after adding/updating env vars

### Issue: No emails being sent

**Check:**
1. cron-job.org shows 200 OK responses
2. Resend dashboard shows sent emails
3. Test manually:
```bash
curl -X POST http://localhost:3000/api/notifications/trigger
```
4. Check Vercel logs for errors

---

## Resources

📄 **Full Deployment Guide:** `/app/docs/EMAIL_NOTIFICATIONS_DEPLOYMENT.md`  
📄 **Setup Guide:** `/app/docs/EMAIL_NOTIFICATIONS.md`  
✅ **Test Checklist:** `/app/docs/EMAIL_NOTIFICATIONS_TEST_CHECKLIST.md`  

🌐 **External Services:**
- cron-job.org: https://cron-job.org
- GitHub Actions Docs: https://docs.github.com/en/actions
- Vercel Cron Docs: https://vercel.com/docs/cron-jobs

---

## Summary

**Before:**
- ❌ `vercel.json` with `*/15 * * * *` blocking deployments
- ❌ Incompatible with Vercel Hobby plan

**After:**
- ✅ Remove `vercel.json`
- ✅ Use cron-job.org (free, reliable)
- ✅ Deployments work normally
- ✅ Email notifications run every 15 minutes

**Time to fix:** ~5 minutes  
**Cost:** $0 (completely free)
