# Email Notifications - Production Deployment Guide

## ⚠️ Important: Vercel Cron Limitations

**Vercel Hobby (Free) Plan:**
- ❌ Does NOT support `*/15 * * * *` (every 15 minutes)
- ✅ Only supports daily cron jobs (once per 24 hours)
- ⚠️ Incompatible cron config in `vercel.json` will **block deployments**

**Vercel Pro Plan ($20/month):**
- ✅ Supports any cron frequency
- ✅ Can use `*/15 * * * *` in `vercel.json`

---

## Recommended Solutions

### Option 1: cron-job.org (Free, Recommended)

**Pros:**
- ✅ Completely free
- ✅ Reliable (99.9% uptime)
- ✅ No code changes needed
- ✅ Works with Vercel Hobby plan
- ✅ Email alerts on failures
- ✅ Execution logs and statistics

**Setup (5 minutes):**

1. **Create Account:**
   - Go to https://cron-job.org
   - Sign up (free, no credit card)
   - Verify email

2. **Create Cron Job:**
   - Title: `Hidalgo BAzar Email Notifications`
   - URL: `https://your-app.vercel.app/api/notifications/check-unread`
   - Schedule: Every 15 minutes (`*/15 * * * *`)
   - Headers:
     - Name: `Authorization`
     - Value: `Bearer YOUR_CRON_SECRET`
   - Enable failure notifications

3. **Test:**
   - Click "Run Job" to test immediately
   - Check logs for "200 OK" response

4. **Save**

**Dashboard Features:**
- View execution history
- Check success/failure rates
- Pause/resume jobs
- Get email alerts

---

### Option 2: GitHub Actions (Free, Git-Based)

**Pros:**
- ✅ Free (included with GitHub)
- ✅ Configuration in repo (version controlled)
- ✅ Works with Vercel Hobby plan
- ✅ Manual trigger available

**Cons:**
- ⚠️ Less reliable than dedicated cron service
- ⚠️ Can be delayed if GitHub Actions queue is busy

**Setup:**

1. **Create Workflow File:**
   - Path: `.github/workflows/email-notifications.yml`
   - See example file in repo

2. **Add GitHub Secret:**
   - Repo → Settings → Secrets → Actions
   - Name: `CRON_SECRET`
   - Value: Your cron secret from `.env`

3. **Update Workflow:**
   - Replace `your-vercel-app.vercel.app` with your actual Vercel URL

4. **Push to GitHub:**
   - Workflow will run every 15 minutes automatically
   - Check Actions tab for logs

---

### Option 3: EasyCron (Free Tier)

**Pros:**
- ✅ Free tier: 10 cron jobs
- ✅ Good reliability
- ✅ Detailed logs

**Setup:**
1. Sign up: https://www.easycron.com
2. Create cron job with same config as cron-job.org
3. Add `Authorization` header

---

### Option 4: Vercel Pro Plan

**Only if you need other Pro features:**
- ✅ Native Vercel Cron support
- ✅ Advanced deployment features
- ✅ Priority support
- ❌ $20/month cost

**Setup:**
1. Upgrade to Vercel Pro
2. Create `vercel.json`:
```json
{
  "crons": [{
    "path": "/api/notifications/check-unread",
    "schedule": "*/15 * * * *"
  }]
}
```
3. Deploy

---

## Configuration Comparison

| Service | Cost | Reliability | Setup Time | Recommended |
|---------|------|-------------|------------|-------------|
| **cron-job.org** | Free | ⭐⭐⭐⭐⭐ | 5 min | ✅ **Best** |
| **GitHub Actions** | Free | ⭐⭐⭐⭐ | 10 min | ✅ Good |
| **EasyCron** | Free | ⭐⭐⭐⭐ | 5 min | ✅ Good |
| **Vercel Cron** | $20/mo | ⭐⭐⭐⭐⭐ | 2 min | ❌ Expensive |

---

## Troubleshooting Vercel Deployment Issues

### Issue: Deployments blocked after adding vercel.json

**Cause:** Incompatible cron schedule for Hobby plan

**Solution:**
1. Delete `vercel.json`
2. Push commit
3. Deployment should resume
4. Use external cron service instead

### Issue: "Hobby accounts are limited to daily cron jobs"

**Solution:**
- Remove `vercel.json` with cron config
- Use cron-job.org or GitHub Actions instead
- OR upgrade to Vercel Pro

### Issue: Cron job not triggering notifications

**Check:**
1. Cron service logs (verify it's calling endpoint)
2. Response is 200 OK
3. `Authorization` header is set correctly
4. URL is correct (https://your-app.vercel.app/api/notifications/check-unread)
5. `CRON_SECRET` in .env matches header value

**Test manually:**
```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" \
     https://your-app.vercel.app/api/notifications/check-unread
```

---

## Monitoring External Cron Jobs

### cron-job.org Dashboard

**View:**
- Last 100 executions
- Success/failure rate
- Average response time
- Failure alerts via email

**Access:**
- Log in to cron-job.org
- Click on your job
- View "Execution history" tab

### GitHub Actions Logs

**View:**
- Repo → Actions tab
- Click on workflow run
- See detailed logs and output

### Verify Emails Are Sending

**Check Resend Dashboard:**
1. Log in to Resend
2. Go to "Logs"
3. Filter by date range
4. Verify emails are being sent every ~15 minutes (when there are unread messages)

---

## Best Practice: Use cron-job.org

**For most users on Vercel Hobby plan:**
1. ✅ Use cron-job.org (free, reliable)
2. ✅ Remove `vercel.json` from repo
3. ✅ Configure cron job in cron-job.org dashboard
4. ✅ Enable failure notifications
5. ✅ Check weekly to ensure it's running

**This gives you:**
- Production-ready reliability
- No cost
- No Vercel plan limitations
- Easy monitoring
- Email alerts if something breaks

---

## Summary

**DO THIS:**
1. Delete `vercel.json` if it exists
2. Set up cron-job.org (5 minutes)
3. Configure job with your Vercel URL + Authorization header
4. Test and verify
5. Done!

**DON'T DO THIS:**
- ❌ Don't use `vercel.json` cron on Hobby plan
- ❌ Don't upgrade to Pro just for cron (use free external service)
- ❌ Don't run cron too frequently (every 15 min is optimal)

---

## Need Help?

**cron-job.org Support:**
- Documentation: https://cron-job.org/en/documentation/
- FAQ: https://cron-job.org/en/faq/

**GitHub Actions:**
- Docs: https://docs.github.com/en/actions

**Vercel Cron:**
- Docs: https://vercel.com/docs/cron-jobs
- Pricing: https://vercel.com/pricing
