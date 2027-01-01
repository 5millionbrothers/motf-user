begin;

alter table public.offerings add column if not exists refund_notice_days smallint check (refund_notice_days in (1,3));
alter table public.market_order_items add column if not exists refund_notice_days smallint check (refund_notice_days in (1,3));

create or replace function public.market_refund_notice_days(explicit_days smallint, category text)
returns smallint language sql immutable set search_path='' as $$
 select coalesce(explicit_days, case
  when category in ('정육','채소·농산물','김치·반찬','채소·김치·반찬') then 3
  when category in ('즉석밥','라면','음료','주류','주류/음료','통조림·가공식품','조미료·소스','숙취해소','일회용품','생활용품') then 1
 end)::smallint;
$$;

create or replace function public.snapshot_market_item_refund_notice()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 select public.market_refund_notice_days(o.refund_notice_days,o.category)
 into new.refund_notice_days from public.offerings o where o.id=new.offering_id;
 return new;
end $$;
drop trigger if exists snapshot_market_item_refund_notice on public.market_order_items;
create trigger snapshot_market_item_refund_notice before insert on public.market_order_items
 for each row execute function public.snapshot_market_item_refund_notice();
-- Leave old orders with no recorded classification for manual review.

create or replace function public.can_cancel_organization_transaction(target_kind text,target_transaction uuid,target_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists (
  select 1 from (
   select r.organization_id,r.booking_contact_user_id,r.customer_id from public.reservations r
    where target_kind='stay' and r.id=target_transaction
   union all
   select o.organization_id,o.booking_contact_user_id,o.customer_id from public.market_orders o
    where target_kind='market' and o.id=target_transaction
  ) tx join public.organizations org on org.id=tx.organization_id
  where public.is_organization_member(org.id,target_user)
   and (org.representative_id=target_user or coalesce(tx.booking_contact_user_id,tx.customer_id)=target_user)
 );
$$;
revoke all on function public.can_cancel_organization_transaction(text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.can_cancel_organization_transaction(text,uuid,uuid) to service_role;

create table if not exists public.verified_review_reward_settings (
 singleton boolean primary key default true check(singleton),
 points integer not null check(points > 0)
);
insert into public.verified_review_reward_settings(points) values(100) on conflict do nothing;

create table if not exists public.verified_review_reward_claims (
 source_key text primary key,
 review_id uuid not null,
 awarded_at timestamptz not null default now()
);
alter table public.verified_review_reward_settings enable row level security;
alter table public.verified_review_reward_claims enable row level security;
revoke all on public.verified_review_reward_settings,public.verified_review_reward_claims from public,anon,authenticated;

create or replace function public.award_verified_review_points()
returns trigger language plpgsql security definer set search_path='' as $$
declare
 row_data jsonb := to_jsonb(new);
 author uuid := new.author_id;
 reservation uuid := (row_data->>'reservation_id')::uuid;
 order_id uuid := coalesce(row_data->>'market_order_id',row_data->>'order_id')::uuid;
 offering uuid := (row_data->>'offering_id')::uuid;
 reward_key text;
 credit integer;
 new_balance integer;
begin
 if author is null or author is distinct from auth.uid() or not exists (
  select from public.profiles p where p.id=author and p.status='approved'
 ) then return new; end if;
 if tg_table_name='reviews' and reservation is not null and order_id is null and exists (
  select from public.reservations r where r.id=reservation and r.status='completed'
  and r.launch_archived_at is null and r.business_id=(row_data->>'business_id')::uuid and
  (case when r.organization_id is null then r.customer_id=author else public.is_organization_member(r.organization_id,author) end)
 ) then
  reward_key := 'stay:'||reservation;
 elsif reservation is null and order_id is not null and exists (
  select from public.market_orders o where o.id=order_id and o.status='completed'
  and o.launch_archived_at is null and
  (case when o.organization_id is null then o.customer_id=author else public.is_organization_member(o.organization_id,author) end)
  and (case when tg_table_name='product_reviews' then exists (
    select from public.market_order_items i where i.order_id=o.id and i.offering_id=offering
  ) else o.business_id=(row_data->>'business_id')::uuid end)
 ) then
  reward_key := case when tg_table_name='product_reviews' then 'product:'||order_id||':'||offering else 'market:'||order_id end;
 else return new;
 end if;
 insert into public.verified_review_reward_claims(source_key,review_id) values(reward_key,new.id) on conflict do nothing;
 if not found then return new; end if;
 select points into strict credit from public.verified_review_reward_settings where singleton;
 insert into public.point_accounts(user_id) values(author) on conflict do nothing;
 update public.point_accounts set balance=balance+credit,lifetime_earned=lifetime_earned+credit,updated_at=now()
 where user_id=author returning balance into new_balance;
 insert into public.point_ledger(user_id,amount,balance_after,entry_type,reason,source_type,source_id)
 values(author,credit,new_balance,'earn','이용 후기 포인트','verified_review_reward',new.id);
 return new;
end $$;
revoke all on function public.award_verified_review_points() from public,anon,authenticated;
drop trigger if exists award_verified_review_points on public.reviews;
create trigger award_verified_review_points after insert on public.reviews for each row execute function public.award_verified_review_points();
drop trigger if exists award_verified_review_points on public.product_reviews;
create trigger award_verified_review_points after insert on public.product_reviews for each row execute function public.award_verified_review_points();

notify pgrst,'reload schema';
commit;
