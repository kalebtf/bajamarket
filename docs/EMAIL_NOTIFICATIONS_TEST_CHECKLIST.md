# Email Notifications - Test Checklist

## Pre-Testing Setup

- [ ] Run SQL migration in Supabase SQL Editor (`/app/migrations/email_notifications.sql`)
- [ ] Sign up for Resend account (https://resend.com)
- [ ] Get Resend API key
- [ ] Add `RESEND_API_KEY` to `/app/.env`
- [ ] Add `CRON_SECRET` to `/app/.env` (use: `openssl rand -base64 32`)
- [ ] Update sender email in `/app/app/api/notifications/check-unread/route.ts` (line 91)
  - Use `onboarding@resend.dev` for testing
  - Or your verified domain for production
- [ ] Restart Next.js server: `sudo supervisorctl restart nextjs`

---

## Test 1: API Endpoint Health Check

**Test:** Verify the notification endpoint is accessible

```bash
curl -X POST http://localhost:3000/api/notifications/trigger
```

**Expected Result:**
```json
{
  "success": true,
  "message": "Email notification check triggered",
  "result": {
    "message": "Email service not configured" // If API key not set
    // OR
    "message": "No unread messages found",
    "processed": 0
  }
}
```

**Status:** [ ] Pass / [ ] Fail

---

## Test 2: Database Table Verification

**Test:** Confirm email_notifications table exists

```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_name = 'email_notifications';
```

**Expected Result:** Table exists

**Status:** [ ] Pass / [ ] Fail

---

## Test 3: End-to-End Email Flow (Critical)

**Setup:**
1. Create two test users:
   - User A (seller): `seller@test.com`
   - User B (buyer): `buyer@test.com`

2. User A creates a test listing

3. User B sends a message to User A about the listing

4. **Important:** User A does NOT read the message

5. Wait 16 minutes (or modify code for testing: change line 48 in check-unread/route.ts to `-1 * 60 * 1000` for 1-minute delay)

6. Trigger notification check:
   ```bash
   curl -X POST http://localhost:3000/api/notifications/trigger
   ```

7. Check User A's email inbox (`seller@test.com`)

**Expected Result:**
- User A receives email with:
  - Subject: "💬 Nuevo mensaje sobre [listing title]"
  - Sender name: User B's name
  - Listing title
  - "Ver mensaje" button linking to chat
  - Professional HTML formatting

**Check Database:**
```sql
SELECT * FROM email_notifications 
WHERE recipient_email = 'seller@test.com'
ORDER BY sent_at DESC;
```

**Status:** [ ] Pass / [ ] Fail

---

## Test 4: Daily Limit (Max 1 Email per Conversation per Day)

**Setup:**
1. Using same conversation from Test 3
2. User B sends ANOTHER message
3. Wait 16 minutes
4. Trigger notification check again

**Expected Result:**
- NO email sent (daily limit reached)
- API response shows: `"skipped": 1`
- Check logs: "⏭️ Skipping - already sent email for conversation"

**Status:** [ ] Pass / [ ] Fail

---

## Test 5: Multiple Conversations

**Setup:**
1. User A creates SECOND listing
2. User B sends message about second listing
3. Wait 16 minutes
4. Trigger notification check

**Expected Result:**
- Email IS sent (different conversation, different listing)
- User A receives email about second listing
- `email_notifications` table has 2 entries with different `conversation_id`

**Status:** [ ] Pass / [ ] Fail

---

## Test 6: Read Message (No Email)

**Setup:**
1. User A creates third listing
2. User B sends message
3. **User A READS the message immediately**
4. Wait 16 minutes
5. Trigger notification check

**Expected Result:**
- NO email sent (message was read)
- API response: `"processed": 0` or skipped

**Status:** [ ] Pass / [ ] Fail

---

## Test 7: Missing Recipient Email

**Setup:**
1. Manually create a message in database with receiver_id pointing to user with no email
2. Trigger notification check

**Expected Result:**
- No crash
- Log shows: "⚠️ No email found for receiver"
- API completes successfully

**Status:** [ ] Pass / [ ] Fail

---

## Test 8: Email Deliverability

**Test:** Check if emails arrive and don't go to spam

**Steps:**
1. Send test email to your real email address
2. Check:
   - [ ] Email arrives in Inbox (not Spam)
   - [ ] HTML renders correctly
   - [ ] "Ver mensaje" button works
   - [ ] Link opens correct chat conversation
   - [ ] Sender name shows as "Hidalgo BAzar's"

**Status:** [ ] Pass / [ ] Fail

---

## Test 9: Resend Dashboard Verification

**Test:** Verify emails appear in Resend dashboard

**Steps:**
1. Log in to Resend dashboard
2. Go to "Logs" section
3. Check recent email sends

**Expected:**
- Email shows as "Delivered"
- Recipient matches test user
- Subject matches expected format
- No errors or bounces

**Status:** [ ] Pass / [ ] Fail

---

## Test 10: Error Handling (Invalid API Key)

**Setup:**
1. Temporarily change `RESEND_API_KEY` to invalid value
2. Trigger notification check

**Expected Result:**
- No crash
- Error logged but API returns 200
- Response indicates email service error

**Status:** [ ] Pass / [ ] Fail

---

## Test 11: Rate Limiting (Batch Processing)

**Setup:**
1. Create 5 unread messages from different conversations
2. All older than 15 minutes
3. Trigger notification check

**Expected Result:**
- All 5 emails sent
- 150ms delay between each (check logs for timing)
- No rate limit errors from Resend

**Status:** [ ] Pass / [ ] Fail

---

## Test 12: Cron Authorization

**Test:** Verify cron endpoint requires authorization

```bash
# Without auth header (should fail)
curl http://localhost:3000/api/notifications/check-unread

# With auth header (should succeed)
curl -H "Authorization: Bearer YOUR_CRON_SECRET" \
     http://localhost:3000/api/notifications/check-unread
```

**Expected Result:**
- First request: 401 Unauthorized
- Second request: 200 OK with processing results

**Status:** [ ] Pass / [ ] Fail

---

## Test 13: Production Cron Setup (if applicable)

**If deploying to Vercel:**
- [ ] Create `vercel.json` in project root
- [ ] Add cron configuration
- [ ] Deploy to Vercel
- [ ] Verify cron runs automatically every 15 minutes
- [ ] Check Vercel dashboard → Deployments → Cron Jobs

**Manual verification:**
- Wait 15 minutes after deployment
- Check Resend logs for automated sends
- Check application logs in Vercel

**Status:** [ ] Pass / [ ] Fail / [ ] N/A

---

## Test 14: Email Content Validation

**Checklist for email content:**
- [ ] Subject line is clear and actionable
- [ ] Sender name is "Hidalgo BAzar's"
- [ ] Recipient name is personalized (not "Usuario")
- [ ] Sender name is correct
- [ ] Listing title is accurate
- [ ] "Ver mensaje" button is prominent and works
- [ ] Email is mobile-responsive
- [ ] Spanish language throughout
- [ ] No broken images or styling issues
- [ ] Footer includes unsubscribe info (basic version)

**Status:** [ ] Pass / [ ] Fail

---

## Test 15: Performance Check

**Test:** Measure notification check performance

```bash
time curl -X POST http://localhost:3000/api/notifications/trigger
```

**Expected Result:**
- Response time: < 5 seconds for 10 messages
- Response time: < 30 seconds for 50 messages
- No timeouts
- Logs show processing speed

**Status:** [ ] Pass / [ ] Fail

---

## Common Issues & Solutions

### Issue: Emails not arriving

**Check:**
1. `RESEND_API_KEY` is set correctly in `.env`
2. Sender email is verified or using `onboarding@resend.dev`
3. Check Resend dashboard for delivery status
4. Check spam folder
5. Look for errors in server logs: `tail -f /var/log/supervisor/nextjs.out.log`

### Issue: Emails going to spam

**Solutions:**
1. Verify your domain with Resend
2. Use professional sender address (not onboarding@resend.dev)
3. Add SPF/DKIM/DMARC records
4. Start with low volume, increase gradually

### Issue: Duplicate emails

**Check:**
1. Database has unique constraint on `(conversation_id, recipient_id, message_id)`
2. 24-hour check is working properly
3. Cron not running too frequently

### Issue: Wrong conversation link

**Check:**
1. Chat URL format matches: `/messages?listing=${listing_id}&user=${sender_id}`
2. IDs are correct in message record
3. Test clicking link from email

---

## Sign-off

**Tested by:** _______________  
**Date:** _______________  
**Environment:** [ ] Local [ ] Staging [ ] Production  
**Overall Status:** [ ] All tests passed [ ] Issues found (see notes)  

**Notes:**
_______________________________________________
_______________________________________________
_______________________________________________
