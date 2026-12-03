-- Adds editable coupon details without removing or rewriting existing surprises.
alter table public.calendar_days
  add column if not exists coupon_code text,
  add column if not exists coupon_valid_until date,
  add column if not exists coupon_conditions text;

alter table public.calendar_days
  drop constraint if exists calendar_days_content_type_check;

alter table public.calendar_days
  add constraint calendar_days_content_type_check
  check (content_type in ('text', 'image', 'video', 'audio', 'link', 'coupon'));
