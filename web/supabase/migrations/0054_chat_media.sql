-- Voice notes, photos and files that customers send in Messages (WhatsApp or text).
-- The server copies each file from Twilio into a PRIVATE bucket, under the business's
-- own folder, then asks Twilio to delete its copy. Owners see them through the app only.
-- Safe to run twice.

alter table public.messages
  -- Twilio's link to the file, kept until the copy is saved (or it failed).
  add column if not exists media_url text not null default '' check (length(media_url) <= 1000),
  -- Where the copy lives in the "chat-media" bucket: <business id>/<conversation id>/<message id>.
  add column if not exists media_path text not null default '' check (length(media_path) <= 300),
  add column if not exists media_type text not null default '' check (length(media_type) <= 100),
  -- The translation read out loud (made the first time the owner taps "Hear it").
  add column if not exists speech_path text not null default '' check (length(speech_path) <= 300);

-- Reading a message out loud is a new paid service to count toward the daily safety ceiling.
-- 'call' belongs to 0055 (translated phone calls); both files list both kinds, so either order works.
alter table public.usage_events drop constraint if exists usage_events_kind_check;
alter table public.usage_events add constraint usage_events_kind_check
  check (kind in ('ai_draft', 'ai_translate', 'ai_other', 'voice', 'sms', 'whatsapp', 'email', 'call', 'tts'));

-- The bucket. Private: no policies for signed-in people, only the server reads and writes.
-- 16 MB a file, WhatsApp's own limit for voice notes, photos and videos.
insert into storage.buckets (id, name, public, file_size_limit)
values ('chat-media', 'chat-media', false, 16777216)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit;
