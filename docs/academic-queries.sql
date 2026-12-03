-- 15 independent read-only statements. Run as postgres in Supabase SQL Editor after seed.
-- 1. Schema inventory.
select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by table_name;
-- 2. Listings with seller, hostel and category.
select l.title,l.kind,l.price_inr,l.status,s.full_name,h.name hostel,c.name category from public.listings l join public.students s on s.id=l.seller_id join public.hostels h on h.code=s.hostel_code join public.categories c on c.slug=l.category_slug order by l.created_at desc;
-- 3. Category counts including empty categories.
select c.name,count(l.id) listings,round(avg(l.price_inr),0) average_inr from public.categories c left join public.listings l on l.category_slug=c.slug group by c.slug,c.name order by listings desc;
-- 4. Available items cheaper than their category average.
select l.title,l.price_inr from public.listings l where l.kind='sale' and l.status='available' and l.price_inr<(select avg(x.price_inr) from public.listings x where x.category_slug=l.category_slug and x.kind='sale' and x.status='available');
-- 5. Combined full-text, hostel, category and price filters.
select title,price_inr from public.search_listings('calculator','lab','PG-2',null,500,'sale','price_asc');
-- 6. Request-to-product matches.
select title,price_inr from public.matching_listings('00000000-0000-4000-8000-030000000001');
-- 7. Inventory per hostel.
select * from public.hostel_listing_stats order by listings desc,name;
-- 8. Overall completion totals.
select * from public.marketplace_stats;
-- 9. Thread member counts and message counts.
select c.id,count(distinct cm.student_id) participants,(select count(*) from public.messages m where m.conversation_id=c.id) messages from public.conversations c join public.conversation_members cm on cm.conversation_id=c.id group by c.id;
-- 10. Students with no listings (NOT EXISTS).
select s.full_name from public.students s where not exists(select 1 from public.listings l where l.seller_id=s.id);
-- 11. Chronological messages with sender names.
select m.conversation_id,s.full_name,m.body,m.created_at from public.messages m join public.students s on s.id=m.sender_id order by m.conversation_id,m.created_at,m.id;
-- 12. Rank priced items within each category.
select title,category_slug,price_inr,dense_rank() over(partition by category_slug order by price_inr) price_rank from public.listings where kind='sale' and status='available';
-- 13. Categories with multiple open requests (HAVING).
select category_slug,count(*) requests from public.requests where status='open' group by category_slug having count(*)>1;
-- 14. Daily posting activity with UNION ALL and aggregation.
select posted_on,sum(posts) posts from (select created_at::date as posted_on,count(*) posts from public.listings group by 1 union all select created_at::date,count(*) from public.requests group by 1) activity group by posted_on order by posted_on;
-- 15. Constraint inventory for referential integrity discussion.
select table_name,constraint_type,constraint_name from information_schema.table_constraints where table_schema='public' order by table_name,constraint_type;
