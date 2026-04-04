-- Email Notifications Tracking Table
-- Run this in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS email_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id TEXT NOT NULL,
  recipient_id UUID NOT NULL REFERENCES users(id),
  recipient_email TEXT NOT NULL,
  message_id UUID NOT NULL REFERENCES messages(id),
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT unique_notification UNIQUE (conversation_id, recipient_id, message_id)
);

-- Index for fast conversation lookups
CREATE INDEX IF NOT EXISTS idx_email_notifications_conversation_date 
  ON email_notifications(conversation_id, sent_at DESC);

-- Index for recipient lookups
CREATE INDEX IF NOT EXISTS idx_email_notifications_recipient 
  ON email_notifications(recipient_id, sent_at DESC);

-- Add comment
COMMENT ON TABLE email_notifications IS 'Tracks email notifications sent for unread chat messages to prevent spam';
