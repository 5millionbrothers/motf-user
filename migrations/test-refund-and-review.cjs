const { PGlite } = require(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const db = new PGlite();
const u = "11111111-1111-4111-8111-111111111111";
const v = "22222222-2222-4222-8222-222222222222";
const w = "33333333-3333-4333-8333-333333333333";
const id = "44444444-4444-4444-8444-444444444444";

async function main() {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
    create table profiles(id uuid primary key,status text);
    create table organizations(id uuid primary key,representative_id uuid);
    create table organization_members(org uuid,usr uuid);
    create function is_organization_member(uuid,uuid) returns boolean language sql as $$ select exists(select from public.organization_members where org=$1 and usr=$2) $$;
    create table reservations(id uuid primary key,customer_id uuid,organization_id uuid,booking_contact_user_id uuid,business_id uuid,status text,launch_archived_at timestamptz);
    create table market_orders (like reservations including all);
    create table offerings(id uuid primary key,category text);
    create table market_order_items(order_id uuid,offering_id uuid);
    create table reviews(id uuid default gen_random_uuid(),author_id uuid,business_id uuid,reservation_id uuid,market_order_id uuid);
    create table product_reviews(id uuid default gen_random_uuid(),author_id uuid,order_id uuid,offering_id uuid);
    create table point_accounts(user_id uuid primary key,balance integer default 0,lifetime_earned integer default 0,updated_at timestamptz);
    create table point_ledger(user_id uuid,amount integer,balance_after integer,entry_type text,reason text,source_type text,source_id uuid);
  `);
  const migration = readFileSync(__dirname + "/refund-and-review-points.sql", "utf8");
  await db.exec(migration);
  await db.exec(migration);
  await db.exec(`
    set test.uid='${u}';
    insert into profiles values('${u}','approved'),('${v}','approved'),('${w}','approved');
    insert into offerings(id,category) values('${id}','정육');
    insert into market_order_items(order_id,offering_id) values('${id}','${id}');
    insert into organizations values('${id}','${v}');
    insert into organization_members values('${id}','${u}'),('${id}','${v}'),('${id}','${w}');
    insert into reservations values('${id}','${u}','${id}','${u}','${id}','completed',null);
    insert into market_orders select * from reservations;
    insert into reviews(author_id,business_id,reservation_id) values('${u}','${id}','${id}');
    insert into reviews(author_id,business_id,reservation_id) values('${u}','${id}','${id}');
    insert into reviews(author_id,business_id,market_order_id) values('${u}','${id}','${id}');
    insert into product_reviews(author_id,order_id,offering_id) values('${u}','${id}','${id}');
    set test.uid='${w}';
    insert into product_reviews(author_id,order_id,offering_id) values('${w}','${id}','${id}');
  `);
  const scalar = async sql => (await db.query(sql)).rows[0].value;
  assert.equal(await scalar("select sum(amount)::int value from point_ledger"), 300);
  assert.equal(await scalar("select refund_notice_days value from market_order_items"), 3);
  for (const [who, expected] of [[u,true], [v,true], [w,false]]) {
    assert.equal(await scalar(`select can_cancel_organization_transaction('stay','${id}','${who}') value`), expected);
  }
  console.log("PASS: migration replay, item snapshot, verified review rewards, duplicates, cancellation roles");
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.close());
