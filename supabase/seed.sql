-- Generated from data/fixtures.mjs. Safe to run again.
begin;
insert into public.students (id, full_name, college_id, hostel_code, is_demo) values
  ('00000000-0000-4000-8000-010000000001', 'Jasmine Kaur', 'DEMO-001', 'A', 'true'),
  ('00000000-0000-4000-8000-010000000002', 'Geet', 'DEMO-002', 'B', 'true'),
  ('00000000-0000-4000-8000-010000000003', 'Dhananjay Chauhan', 'DEMO-003', 'C', 'true'),
  ('00000000-0000-4000-8000-010000000004', 'Devang Pandey', 'DEMO-004', 'D', 'true'),
  ('00000000-0000-4000-8000-010000000005', 'Jyotirmay', 'DEMO-005', 'H', 'true'),
  ('00000000-0000-4000-8000-010000000006', 'Diksha', 'DEMO-006', 'J', 'true'),
  ('00000000-0000-4000-8000-010000000007', 'Anjali', 'DEMO-007', 'K', 'true'),
  ('00000000-0000-4000-8000-010000000008', 'Divyank Rajput', 'DEMO-008', 'L', 'true'),
  ('00000000-0000-4000-8000-010000000009', 'Jasleen Kaur', 'DEMO-009', 'M', 'true'),
  ('00000000-0000-4000-8000-010000000010', 'Ishneet Kaur', 'DEMO-010', 'O', 'true'),
  ('00000000-0000-4000-8000-010000000011', 'Aryan Pandey', 'DEMO-011', 'E', 'true'),
  ('00000000-0000-4000-8000-010000000012', 'Abhinav Tripathi', 'DEMO-012', 'G', 'true'),
  ('00000000-0000-4000-8000-010000000013', 'Jasmine Kaur', 'DEMO-013', 'I', 'true'),
  ('00000000-0000-4000-8000-010000000014', 'Geet', 'DEMO-014', 'N', 'true'),
  ('00000000-0000-4000-8000-010000000015', 'Dhananjay Chauhan', 'DEMO-015', 'PG', 'true'),
  ('00000000-0000-4000-8000-010000000016', 'Devang Pandey', 'DEMO-016', 'Q', 'true'),
  ('00000000-0000-4000-8000-010000000017', 'Jyotirmay', 'DEMO-017', 'PG-2', 'true'),
  ('00000000-0000-4000-8000-010000000018', 'Diksha', 'DEMO-018', 'B', 'true'),
  ('00000000-0000-4000-8000-010000000019', 'Anjali', 'DEMO-019', 'I', 'true'),
  ('00000000-0000-4000-8000-010000000020', 'Divyank Rajput', 'DEMO-020', 'H', 'true')
on conflict (id) do nothing;

insert into public.listings (id, seller_id, title, category_slug, condition, kind, price_inr, exchange_for, cover_path, description, status, created_at) values
  ('00000000-0000-4000-8000-020000000001', '00000000-0000-4000-8000-010000000002', 'MacBook Air M1, 256 GB', 'electronics', 'Good', 'sale', 35500, null, 'demo/laptop.webp', '8 GB RAM, original charger and a small scuff by the hinge. Test it at pickup.', 'available', now() - interval '60 minutes'),
  ('00000000-0000-4000-8000-020000000002', '00000000-0000-4000-8000-010000000003', 'Computer science book set', 'books', 'Good', 'sale', 950, null, 'demo/books.webp', 'DBMS, Operating Systems and Data Structures. Light pencil notes in two chapters.', 'available', now() - interval '12 minutes'),
  ('00000000-0000-4000-8000-020000000003', '00000000-0000-4000-8000-010000000001', 'Mesh study chair', 'furniture', 'Good', 'sale', 1800, null, 'demo/chair.webp', 'Height lever and wheels work. A comfortable chair for a hostel study desk.', 'available', now() - interval '226 minutes'),
  ('00000000-0000-4000-8000-020000000004', '00000000-0000-4000-8000-010000000004', '21-speed campus bicycle', 'cycles', 'Good', 'sale', 5200, null, 'demo/cycle.webp', '26-inch wheels, recently serviced brakes and a cable lock included.', 'available', now() - interval '11 minutes'),
  ('00000000-0000-4000-8000-020000000005', '00000000-0000-4000-8000-010000000005', 'Scientific calculator, 991 series', 'lab', 'Like new', 'sale', 750, null, 'demo/calculator.webp', 'Two-line display, slide cover and a fresh battery. All functions tested.', 'available', now() - interval '10 minutes'),
  ('00000000-0000-4000-8000-020000000006', '00000000-0000-4000-8000-010000000006', 'Over-ear wireless headphones', 'electronics', 'Good', 'sale', 1100, null, 'demo/headphones.webp', 'Padded ear cups and USB charging. Happy to demonstrate Bluetooth at pickup.', 'available', now() - interval '475 minutes'),
  ('00000000-0000-4000-8000-020000000007', '00000000-0000-4000-8000-010000000007', 'Compact mechanical keyboard', 'electronics', 'Good', 'sale', 1650, null, 'demo/keyboard.webp', 'Wired tenkeyless keyboard with tactile switches and a detachable cable.', 'available', now() - interval '558 minutes'),
  ('00000000-0000-4000-8000-020000000008', '00000000-0000-4000-8000-010000000008', 'White cotton lab coat, size M', 'clothing', 'Like new', 'sale', 300, null, 'demo/coat.webp', 'Washed and worn for one lab course. Two lower pockets and button closure.', 'available', now() - interval '641 minutes'),
  ('00000000-0000-4000-8000-020000000009', '00000000-0000-4000-8000-010000000009', 'Single foam hostel mattress', 'hostel', 'Good', 'sale', 950, null, 'demo/mattress.webp', 'Three-inch foam with a washable cover. Fits a standard single hostel cot.', 'available', now() - interval '724 minutes'),
  ('00000000-0000-4000-8000-020000000010', '00000000-0000-4000-8000-010000000010', '1.5 litre electric kettle', 'hostel', 'Good', 'sale', 480, null, 'demo/kettle.webp', 'Stainless body, working auto cut-off and a detachable base.', 'available', now() - interval '807 minutes'),
  ('00000000-0000-4000-8000-020000000011', '00000000-0000-4000-8000-010000000011', 'Badminton racket with shuttles', 'sports', 'Good', 'sale', 650, null, 'demo/badminton.webp', 'Racket has a fresh overgrip. Includes a sleeve and two practice shuttles.', 'available', now() - interval '890 minutes'),
  ('00000000-0000-4000-8000-020000000012', '00000000-0000-4000-8000-010000000012', 'Outdoor basketball, size 7', 'sports', 'Fair', 'sale', 380, null, 'demo/basketball.webp', 'Grip shows regular court use. Holds air and has no punctures.', 'available', now() - interval '973 minutes'),
  ('00000000-0000-4000-8000-020000000013', '00000000-0000-4000-8000-010000000013', 'Adjustable reading lamp', 'hostel', 'Like new', 'sale', 550, null, 'demo/lamp.webp', 'Metal desk lamp with a warm-white LED bulb and a working tilt joint.', 'available', now() - interval '13 minutes'),
  ('00000000-0000-4000-8000-020000000014', '00000000-0000-4000-8000-010000000014', 'Folding lap desk', 'furniture', 'Good', 'sale', 420, null, 'demo/desk.webp', 'Portable wooden desk. Folding feet fit under the bed between study sessions.', 'available', now() - interval '1139 minutes'),
  ('00000000-0000-4000-8000-020000000015', '00000000-0000-4000-8000-010000000015', 'Insulated steel water bottle', 'hostel', 'Good', 'sale', 320, null, 'demo/flask.webp', 'One-litre flask, cleaned and leak-tested. A few scratches on the base.', 'available', now() - interval '1222 minutes'),
  ('00000000-0000-4000-8000-020000000016', '00000000-0000-4000-8000-010000000016', 'Four-socket extension board', 'electronics', 'Good', 'sale', 280, null, 'demo/power.webp', 'Two-metre cord and individual switches. All four sockets work.', 'available', now() - interval '1305 minutes'),
  ('00000000-0000-4000-8000-020000000017', '00000000-0000-4000-8000-010000000017', 'Navy laptop backpack', 'hostel', 'Like new', 'sale', 650, null, 'demo/backpack.webp', 'Padded compartment for a 15-inch laptop. Zips and shoulder straps are intact.', 'available', now() - interval '1388 minutes'),
  ('00000000-0000-4000-8000-020000000018', '00000000-0000-4000-8000-010000000018', 'Cricket batting pads, adult', 'sports', 'Good', 'sale', 900, null, 'demo/cricket.webp', 'Lightweight right-handed pads. Straps and knee padding in good condition.', 'sold', now() - interval '1471 minutes'),
  ('00000000-0000-4000-8000-020000000019', '00000000-0000-4000-8000-010000000019', 'Navy sweatshirt, size L', 'clothing', 'Good', 'exchange', null, 'A medium sweatshirt', 'demo/sweatshirt.webp', 'Clean crew-neck sweatshirt. Looking to swap for a medium before winter.', 'exchanged', now() - interval '1554 minutes'),
  ('00000000-0000-4000-8000-020000000020', '00000000-0000-4000-8000-010000000020', 'Exercise mat with carry strap', 'sports', 'Like new', 'sale', 350, null, 'demo/yoga.webp', 'Non-slip mat used for indoor stretching. Rolls up for easy storage.', 'available', now() - interval '1637 minutes'),
  ('00000000-0000-4000-8000-020000000021', '00000000-0000-4000-8000-010000000001', 'Single-speed commuter cycle', 'cycles', 'Fair', 'sale', 2300, null, 'demo/cycle.webp', 'Reliable ride between the hostel and academic block. Some paint wear on frame.', 'reserved', now() - interval '1720 minutes'),
  ('00000000-0000-4000-8000-020000000022', '00000000-0000-4000-8000-010000000011', 'First-year engineering books', 'books', 'Good', 'exchange', null, 'Second-year reference books', 'demo/books.webp', 'Three course books with neat underlining. Open to an exchange at the library.', 'available', now() - interval '1803 minutes'),
  ('00000000-0000-4000-8000-020000000023', '00000000-0000-4000-8000-010000000015', 'USB keyboard for lab work', 'electronics', 'Fair', 'sale', 390, null, 'demo/keyboard.webp', 'Wired keyboard with working keys. Cosmetic wear on the space bar.', 'available', now() - interval '1886 minutes'),
  ('00000000-0000-4000-8000-020000000024', '00000000-0000-4000-8000-010000000013', 'Spare lab coat, size S', 'clothing', 'Good', 'exchange', null, 'A medium lab coat', 'demo/coat.webp', 'Clean white coat with short sleeves. Need a size larger this semester.', 'available', now() - interval '1969 minutes'),
  ('00000000-0000-4000-8000-020000000025', '00000000-0000-4000-8000-010000000017', 'Exam scientific calculator', 'lab', 'Good', 'sale', 450, null, 'demo/calculator.webp', 'Includes protective cover. Used for two semesters and ready for the next exam.', 'available', now() - interval '2052 minutes'),
  ('00000000-0000-4000-8000-020000000026', '00000000-0000-4000-8000-010000000016', 'Compact steel kettle', 'hostel', 'Like new', 'sale', 600, null, 'demo/kettle.webp', 'One-litre kettle used for a month. Original base and carton included.', 'available', now() - interval '2135 minutes'),
  ('00000000-0000-4000-8000-020000000027', '00000000-0000-4000-8000-010000000008', 'Badminton practice racket', 'sports', 'Fair', 'exchange', null, 'A size 7 basketball', 'demo/badminton.webp', 'Strung practice racket with a worn grip. Looking to try basketball instead.', 'available', now() - interval '2218 minutes'),
  ('00000000-0000-4000-8000-020000000028', '00000000-0000-4000-8000-010000000012', 'Hostel study table', 'furniture', 'Good', 'sale', 750, null, 'demo/desk.webp', 'Small folding table with enough space for a laptop and a notebook.', 'available', now() - interval '2301 minutes'),
  ('00000000-0000-4000-8000-020000000029', '00000000-0000-4000-8000-010000000018', 'Spare single mattress', 'hostel', 'Fair', 'sale', 550, null, 'demo/mattress.webp', 'Single-cot mattress with a removable cover. Pick up near the hostel gate.', 'available', now() - interval '2384 minutes'),
  ('00000000-0000-4000-8000-020000000030', '00000000-0000-4000-8000-010000000019', 'Foldable wired headphones', 'electronics', 'Good', 'sale', 500, null, 'demo/headphones.webp', '3.5 mm jack and working microphone. Ear cushions were replaced this term.', 'sold', now() - interval '2467 minutes')
on conflict (id) do nothing;

insert into public.requests (id, requester_id, title, category_slug, budget_inr, description, created_at) values
  ('00000000-0000-4000-8000-030000000001', '00000000-0000-4000-8000-010000000001', 'Need a scientific calculator under ₹500', 'lab', 500, 'Looking for a working scientific calculator with a cover. Can pick up after class.', now() - interval '45 minutes'),
  ('00000000-0000-4000-8000-030000000002', '00000000-0000-4000-8000-010000000002', 'Looking for a used bicycle', 'cycles', 3200, 'A single-speed cycle is fine. I can meet near the main gate to try it.', now() - interval '147 minutes'),
  ('00000000-0000-4000-8000-030000000003', '00000000-0000-4000-8000-010000000003', 'DBMS reference book', 'books', 400, 'Looking for a clean second-hand database systems textbook for this semester.', now() - interval '249 minutes'),
  ('00000000-0000-4000-8000-030000000004', '00000000-0000-4000-8000-010000000004', 'Single mattress for hostel cot', 'hostel', 1000, 'Need a clean foam mattress that fits a standard single bed.', now() - interval '351 minutes'),
  ('00000000-0000-4000-8000-030000000005', '00000000-0000-4000-8000-010000000005', 'Badminton racket for practice', 'sports', 550, 'A beginner racket with usable strings would work. Pickup at the sports complex.', now() - interval '453 minutes'),
  ('00000000-0000-4000-8000-030000000006', '00000000-0000-4000-8000-010000000006', 'Quiet wired keyboard', 'electronics', 650, 'Need a full working keyboard for evening lab assignments.', now() - interval '555 minutes'),
  ('00000000-0000-4000-8000-030000000007', '00000000-0000-4000-8000-010000000007', 'Lab coat for chemistry practical', 'clothing', 350, 'Looking for a washed medium coat before the next practical.', now() - interval '657 minutes'),
  ('00000000-0000-4000-8000-030000000008', '00000000-0000-4000-8000-010000000008', 'Small folding study desk', 'furniture', 800, 'Seeking a compact folding desk with stable feet for a hostel room.', now() - interval '759 minutes'),
  ('00000000-0000-4000-8000-030000000009', '00000000-0000-4000-8000-010000000009', 'Kettle with auto cut-off', 'hostel', 550, 'Looking for a one-litre kettle with a functioning base and lid.', now() - interval '861 minutes'),
  ('00000000-0000-4000-8000-030000000010', '00000000-0000-4000-8000-010000000010', 'Borrow or exchange a yoga mat', 'sports', null, 'Can exchange my spare gym bottle or agree on a price at pickup.', now() - interval '963 minutes')
on conflict (id) do nothing;

insert into public.conversations (id, listing_id, request_id, started_by, created_at) values
  ('00000000-0000-4000-8000-040000000001', '00000000-0000-4000-8000-020000000001', null, '00000000-0000-4000-8000-010000000001', now() - interval '28 minutes'),
  ('00000000-0000-4000-8000-040000000002', '00000000-0000-4000-8000-020000000003', null, '00000000-0000-4000-8000-010000000002', now() - interval '27 minutes'),
  ('00000000-0000-4000-8000-040000000003', null, '00000000-0000-4000-8000-030000000001', '00000000-0000-4000-8000-010000000005', now() - interval '26 minutes'),
  ('00000000-0000-4000-8000-040000000004', '00000000-0000-4000-8000-020000000004', null, '00000000-0000-4000-8000-010000000011', now() - interval '25 minutes'),
  ('00000000-0000-4000-8000-040000000005', null, '00000000-0000-4000-8000-030000000005', '00000000-0000-4000-8000-010000000020', now() - interval '24 minutes')
on conflict (id) do nothing;

insert into public.conversation_members (conversation_id, student_id) values
  ('00000000-0000-4000-8000-040000000001', '00000000-0000-4000-8000-010000000001'),
  ('00000000-0000-4000-8000-040000000001', '00000000-0000-4000-8000-010000000002'),
  ('00000000-0000-4000-8000-040000000002', '00000000-0000-4000-8000-010000000002'),
  ('00000000-0000-4000-8000-040000000002', '00000000-0000-4000-8000-010000000001'),
  ('00000000-0000-4000-8000-040000000003', '00000000-0000-4000-8000-010000000005'),
  ('00000000-0000-4000-8000-040000000003', '00000000-0000-4000-8000-010000000001'),
  ('00000000-0000-4000-8000-040000000004', '00000000-0000-4000-8000-010000000011'),
  ('00000000-0000-4000-8000-040000000004', '00000000-0000-4000-8000-010000000004'),
  ('00000000-0000-4000-8000-040000000005', '00000000-0000-4000-8000-010000000020'),
  ('00000000-0000-4000-8000-040000000005', '00000000-0000-4000-8000-010000000005')
on conflict (conversation_id,student_id) do nothing;

insert into public.messages (id, conversation_id, sender_id, body, created_at) values
  ('00000000-0000-4000-8000-050000000001', '00000000-0000-4000-8000-040000000001', '00000000-0000-4000-8000-010000000001', 'Could I check the battery health before deciding?', now() - interval '20 minutes'),
  ('00000000-0000-4000-8000-050000000002', '00000000-0000-4000-8000-040000000001', '00000000-0000-4000-8000-010000000002', 'Yes. I can show the battery settings in person.', now() - interval '19 minutes'),
  ('00000000-0000-4000-8000-050000000003', '00000000-0000-4000-8000-040000000001', '00000000-0000-4000-8000-010000000001', 'Great, is the library entrance convenient?', now() - interval '18 minutes'),
  ('00000000-0000-4000-8000-050000000011', '00000000-0000-4000-8000-040000000002', '00000000-0000-4000-8000-010000000002', 'Does the chair fit under a standard desk?', now() - interval '17 minutes'),
  ('00000000-0000-4000-8000-050000000012', '00000000-0000-4000-8000-040000000002', '00000000-0000-4000-8000-010000000001', 'Yes, the seat height is adjustable.', now() - interval '16 minutes'),
  ('00000000-0000-4000-8000-050000000013', '00000000-0000-4000-8000-040000000002', '00000000-0000-4000-8000-010000000002', 'I will bring a tape measure when we meet.', now() - interval '15 minutes'),
  ('00000000-0000-4000-8000-050000000021', '00000000-0000-4000-8000-040000000003', '00000000-0000-4000-8000-010000000005', 'I have a 991 calculator within your budget.', now() - interval '14 minutes'),
  ('00000000-0000-4000-8000-050000000022', '00000000-0000-4000-8000-040000000003', '00000000-0000-4000-8000-010000000001', 'Does it have the slide cover?', now() - interval '13 minutes'),
  ('00000000-0000-4000-8000-050000000023', '00000000-0000-4000-8000-040000000003', '00000000-0000-4000-8000-010000000005', 'Yes, I can bring it after the lab.', now() - interval '12 minutes'),
  ('00000000-0000-4000-8000-050000000031', '00000000-0000-4000-8000-040000000004', '00000000-0000-4000-8000-010000000011', 'What size are the wheels?', now() - interval '11 minutes'),
  ('00000000-0000-4000-8000-050000000032', '00000000-0000-4000-8000-040000000004', '00000000-0000-4000-8000-010000000004', 'They are 26 inches. You can try the cycle near the gate.', now() - interval '10 minutes'),
  ('00000000-0000-4000-8000-050000000033', '00000000-0000-4000-8000-040000000004', '00000000-0000-4000-8000-010000000011', 'Thanks, I would like to try it there.', now() - interval '9 minutes'),
  ('00000000-0000-4000-8000-050000000041', '00000000-0000-4000-8000-040000000005', '00000000-0000-4000-8000-010000000020', 'I have a spare practice racket.', now() - interval '8 minutes'),
  ('00000000-0000-4000-8000-050000000042', '00000000-0000-4000-8000-040000000005', '00000000-0000-4000-8000-010000000005', 'Are the strings still tight?', now() - interval '7 minutes'),
  ('00000000-0000-4000-8000-050000000043', '00000000-0000-4000-8000-040000000005', '00000000-0000-4000-8000-010000000020', 'Yes. We can check them at the sports complex.', now() - interval '6 minutes')
on conflict (id) do nothing;

commit;
