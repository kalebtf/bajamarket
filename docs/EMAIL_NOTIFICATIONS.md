# Email Notifications Setup Guide

## Overview
Email notifications are sent to users when they receive a new chat message that remains unread for 15+ minutes. This prevents spam by limiting to 1 email per conversation per day.

---

## Database Setup

### 1. Run SQL Migration

Execute the SQL script in Supabase SQL Editor:

```bash
# Location: /app/migrations/email_notifications.sql
```

Or run directly:

```sql
CREATE TABLE IF NOT EXISTS email_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id TEXT NOT NULL,
  recipient_id UUID NOT NULL REFERENCES users(id),
  recipient_email TEXT NOT NULL,
  message_id UUID NOT NULL REFERENCES messages(id),
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT unique_notification UNIQUE (conversation_id, recipient_id, message_id)
);

CREATE INDEX IF NOT EXISTS idx_email_notifications_conversation_date 
  ON email_notifications(conversation_id, sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_notifications_recipient 
  ON email_notifications(recipient_id, sent_at DESC);
```

---

## Email Service Setup (Resend)

### 2. Create Resend Account

1. Go to https://resend.com
2. Sign up (free tier: 3,000 emails/month, 100 emails/day)
3. Verify your email

### 3. Domain Verification (Optional but Recommended)

**Option A: Use Testing Domain (Quick Start)**
- Use `onboarding@resend.dev` as sender
- Works immediately, but may go to spam
- Good for testing

**Option B: Verify Your Domain (Production)**
1. Go to Resend Dashboard → Domains
2. Add your domain (e.g., `hidalgobazars.com`)
3. Add DNS records provided by Resend
4. Wait for verification (~10 minutes)
5. Use sender: `notificaciones@yourdomain.com`

### 4. Get API Key

1. Go to Resend Dashboard → API Keys
2. Click "Create API Key"
3. Name: "Hidalgo BAzar's Notifications"
4. Permission: "Sending access"
5. Copy the API key (starts with `re_`)

### 5. Update Environment Variables

Add to `/app/.env`:

```bash
# Resend API Key
RESEND_API_KEY=re_your_actual_api_key_here

# Cron Secret (generate random string)
CRON_SECRET=your_random_secret_here
```

Generate random secret:
```bash
openssl rand -base64 32
```

### 6. Update Email Sender (if using custom domain)

Edit `/app/app/api/notifications/check-unread/route.ts`:

Line 91, change:
```typescript
from: 'Hidalgo BAzar\'s <notificaciones@hidalgobazars.com>',
```

To:
```typescript
from: 'Hidalgo BAzar\'s <notificaciones@yourdomain.com>',
```

Or for testing:
```typescript
from: 'Hidalgo BAzar\'s <onboarding@resend.dev>',
```

### 7. Restart Server

```bash
sudo supervisorctl restart nextjs
```

---

## Scheduling (Cron Job)

### Option 1: Manual Trigger (Testing Only)

Call the trigger endpoint manually:

```bash
curl -X POST http://localhost:3000/api/notifications/trigger
```

Or from browser console:
```javascript
fetch('/api/notifications/trigger', { method: 'POST' })
  .then(r => r.json())
  .then(console.log)
```

### Option 2: cron-job.org (✅ RECOMMENDED for Production)

**Best for Vercel Hobby (Free) Plan users**

⚠️ **Important:** Vercel Hobby plan does NOT support frequent cron jobs. Using `vercel.json` with `*/15 * * * *` will **block your deployments**.

**Setup (5 minutes):**

1. Go to https://cron-job.org and sign up (free)
2. Create new cron job:
   - **Title:** `Hidalgo BAzar Email Notifications`
   - **URL:** `https://your-app.vercel.app/api/notifications/check-unread`
   - **Schedule:** Every 15 minutes (`*/15 * * * *`)
   - **Headers:**
     - Name: `Authorization`
     - Value: `Bearer YOUR_CRON_SECRET`
3. Enable failure notifications
4. Save and test

**See detailed deployment guide:** `/app/docs/EMAIL_NOTIFICATIONS_DEPLOYMENT.md`

### Option 3: GitHub Actions (Alternative)

If you prefer keeping config in repo, use GitHub Actions workflow (see `.github/workflows/email-notifications.yml`)

### Option 4: Vercel Cron (Vercel Pro Plan Only)

❌ **NOT recommended for Hobby plan** - Will block deployments

✅ **Only if you have Vercel Pro ($20/month):**

Create `vercel.json`:
```json
{
  "crons": [{
    "path": "/api/notifications/check-unread",
    "schedule": "*/15 * * * *"
  }]
}
```

### ⚠️ Deployment Warning

**If you see this error on Vercel:**
> "Hobby accounts are limited to daily cron jobs. This cron expression (*/15 * * * *) would run more than once per day."

**Solution:**
1. Delete `vercel.json` from your repo
2. Push commit to resume deployments
3. Use cron-job.org instead (free, works perfectly)

---

## Testing

### Test 1: Manual Trigger

```bash
curl -X POST http://localhost:3000/api/notifications/trigger
```

Expected response:
```json
{
  "success": true,
  "message": "Email notification check triggered",
  "result": {
    "success": true,
    "processed": 0,
    "sent": 0,
    "skipped": 0
  }
}
```

### Test 2: Create Test Scenario

1. **Create two users** (User A and User B)
2. **User A creates a listing**
3. **User B sends message to User A**
4. **Wait 16 minutes** (or temporarily modify code to 1 minute for testing)
5. **Ensure User A hasn't read the message**
6. **Trigger notification check**
7. **Check User A's email inbox**

### Test 3: Verify Database

Check notifications table:
```sql
SELECT * FROM email_notifications ORDER BY sent_at DESC LIMIT 10;
```

### Test 4: Check Logs

```bash
tail -f /var/log/supervisor/nextjs.out.log | grep -i "email\|notification"
```

---

## Monitoring

### Check Email Delivery

Resend Dashboard → Logs
- See all sent emails
- Delivery status
- Open rates (if tracking enabled)
- Bounce/spam reports

### Database Queries

**Emails sent today:**
```sql
SELECT COUNT(*) FROM email_notifications 
WHERE sent_at > NOW() - INTERVAL '1 day';
```

**Most active conversations:**
```sql
SELECT conversation_id, COUNT(*) as email_count
FROM email_notifications
GROUP BY conversation_id
ORDER BY email_count DESC
LIMIT 10;
```

**Recent notifications:**
```sql
SELECT 
  en.sent_at,
  u.name as recipient_name,
  en.recipient_email,
  l.title as listing_title
FROM email_notifications en
JOIN users u ON en.recipient_id = u.id
LEFT JOIN messages m ON en.message_id = m.id
LEFT JOIN listings l ON m.listing_id = l.id
ORDER BY en.sent_at DESC
LIMIT 20;
```

---

## Troubleshooting

### Issue: Emails not sending

**Check:**
1. `RESEND_API_KEY` is set in `.env`
2. API key is valid (test in Resend dashboard)
3. Sender email is verified (or using `onboarding@resend.dev`)
4. Server logs for errors: `tail -f /var/log/supervisor/nextjs.out.log`

**Test API key:**
```bash
curl -X POST 'https://api.resend.com/emails' \
  -H 'Authorization: Bearer YOUR_API_KEY' \
  -H 'Content-Type: application/json' \
  -d '{
    "from": "onboarding@resend.dev",
    "to": "your-email@example.com",
    "subject": "Test",
    "html": "<p>Test email</p>"
  }'
```

### Issue: Emails going to spam

**Solutions:**
1. Verify your domain with Resend
2. Add SPF, DKIM, DMARC records
3. Avoid spam trigger words in subject/body
4. Warm up sending (start slow, increase gradually)
5. Ask users to whitelist your sender address

### Issue: Too many emails

**Check:**
- Conversation deduplication working?
- 24-hour limit being enforced?
- Check `email_notifications` table for duplicates

**Debug query:**
```sql
SELECT conversation_id, COUNT(*) 
FROM email_notifications
WHERE sent_at > NOW() - INTERVAL '1 day'
GROUP BY conversation_id
HAVING COUNT(*) > 1;
```

### Issue: Cron not running

**If using Vercel Cron:**
- Check Vercel dashboard → Deployments → Cron Jobs
- Verify `vercel.json` is in repo root
- Redeploy after adding cron config

**If using external service:**
- Check cron service logs
- Verify URL is publicly accessible
- Ensure `CRON_SECRET` header matches

---

## Rate Limits

### Resend Free Tier:
- 3,000 emails/month
- 100 emails/day
- 10 emails/second

### Current Implementation:
- 150ms delay between emails (6.6 emails/second)
- Max 50 emails per cron run
- Runs every 15 minutes = max 96 runs/day
- Theoretical max: 4,800 emails/day (well above free limit)

**Recommendation:** Monitor usage and upgrade to paid plan ($20/month for 50k emails) when approaching limits.

---

## Cost Estimate

### Scenario: 1,000 active users

**Assumptions:**
- 20% receive unread message daily (200 users)
- 50% of those get email (100 emails/day)
- 3,000 emails/month

**Cost:** $0/month (within free tier)

### Scenario: 10,000 active users

**Assumptions:**
- 20% receive unread message daily (2,000 users)
- 50% of those get email (1,000 emails/day)
- 30,000 emails/month

**Cost:** $20/month (Resend Pro plan)

---

## Future Enhancements

**Phase 2 (Later):**
- User notification preferences (enable/disable email notifications)
- Email digest (multiple messages → one email)
- Rich HTML templates with images
- Unsubscribe link
- Email open/click tracking
- Multiple notification types (price drops, favorites, etc.)
- SMS notifications (Twilio integration)

**Not needed for MVP!**

---

## Support

**Resend Documentation:**
- Docs: https://resend.com/docs
- API Reference: https://resend.com/docs/api-reference
- Support: support@resend.com

**Common Issues:**
- SPF/DKIM setup: https://resend.com/docs/dashboard/domains/authentication
- Rate limits: https://resend.com/docs/dashboard/api-keys/rate-limits
- Webhooks: https://resend.com/docs/dashboard/webhooks/introduction
