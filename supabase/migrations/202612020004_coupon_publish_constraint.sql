-- Preserve the existing publish checks and allow a coupon with meaningful content.
alter table public.calendar_days
  drop constraint if exists calendar_days_published_content_check;

alter table public.calendar_days
  add constraint calendar_days_published_content_check
  check (
    (not published) or
    case content_type
      when 'text' then nullif(btrim(message), '') is not null
      when 'image' then nullif(btrim(content_url), '') is not null
      when 'video' then nullif(btrim(content_url), '') is not null
      when 'audio' then nullif(btrim(content_url), '') is not null
      when 'link' then content_url is not null and content_url ~* '^https://[^[:space:]]+$'
      when 'coupon' then
        nullif(btrim(message), '') is not null
        or nullif(btrim(coupon_code), '') is not null
        or coupon_valid_until is not null
        or nullif(btrim(coupon_conditions), '') is not null
      else false
    end
  );
