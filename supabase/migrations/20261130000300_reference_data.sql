-- Stable reference data is available even without the classroom fixtures.
insert into public.hostels (code, name, residence_group, former_name) values
  ('A', 'Agira Hall', 'Boys', 'Hostel A'),
  ('B', 'Amritam Hall', 'Boys', 'Hostel B'),
  ('C', 'Prithvi Hall', 'Boys', 'Hostel C'),
  ('D', 'Neeram Hall', 'Boys', 'Hostel D'),
  ('H', 'Vyan Hall', 'Boys', 'Hostel H'),
  ('J', 'Tejas Hall', 'Boys', 'Hostel J'),
  ('K', 'Ambaram Hall', 'Boys', 'Hostel K'),
  ('L', 'Viyat Hall', 'Boys', 'Hostel L'),
  ('M', 'Anantam Hall', 'Boys', 'Hostel M'),
  ('O', 'Vyom Hall', 'Boys', 'Hostel O'),
  ('E', 'Vasudha Hall · Block E', 'Girls', 'Hostel E'),
  ('G', 'Vasudha Hall · Block G', 'Girls', 'Hostel G'),
  ('I', 'Ira Hall', 'Girls', 'Hostel I'),
  ('N', 'Ananta Hall', 'Girls', 'Hostel N'),
  ('PG', 'Dhriti Hall', 'Girls', 'Hostel PG'),
  ('Q', 'Vahni Hall', 'Girls', 'Hostel Q'),
  ('PG-2', 'Pavani Hall', 'Girls', 'PG-2')
on conflict (code) do nothing;

insert into public.categories (slug, name, position) values
  ('books', 'Books', 1),
  ('electronics', 'Electronics', 2),
  ('furniture', 'Furniture', 3),
  ('cycles', 'Cycles', 4),
  ('lab', 'Lab equipment', 5),
  ('hostel', 'Hostel essentials', 6),
  ('sports', 'Sports', 7),
  ('clothing', 'Clothing', 8)
on conflict (slug) do nothing;
