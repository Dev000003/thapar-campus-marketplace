# Lab explanation

CampusX lets Thapar students sell or exchange items, post requirements and discuss campus pickup privately. It uses Next.js/React for the interface and PostgreSQL for persistence. For a local practical, PGlite runs the actual PostgreSQL migrations without Docker. A deployed system uses Supabase Auth, PostgreSQL, private Storage and Realtime.

The eight domain tables are hostels, categories, students, listings, requests, conversations, conversation_members and messages. Lookup keys avoid repeating hostel/category names. Membership resolves the student–conversation many-to-many relationship. A composite foreign key ensures every message sender belongs to that conversation. RLS restricts edits to owners and chat reads to members; client-side hiding alone is not security.

A listing is either a priced sale or an exchange with desired terms. CHECK constraints enforce this distinction. Status updates lock the row and compare the expected state. Revisions reject stale edits. Request matching combines category, availability, another owner, budget and English keyword stems; it is deterministic SQL, not machine learning.

Photos live in private storage under the seller/listing/gallery path. Publishing a cover makes that gallery readable by signed-in campus members. Replacing a gallery changes the cover atomically, then cleans up old files. Storage and database changes are not one distributed transaction; failed cleanup may leave owner-only orphan files.

Demo sequence: register two fictional profiles in separate browser contexts; publish a calculator with a photo; search by category and budget; post a calculator request as the other student; open its match and contact the seller; reply; mark the sale sold; refresh and show the stored records. Show the exchange lifecycle with a separate exchange listing.

Viva prompts: Why foreign keys? Referential integrity. Why RLS? Authorization at the database boundary. Why a membership table? Many-to-many normalization and a composite message foreign key. Why revisions? Prevent lost updates. Why transactions? Atomic thread creation and status changes. Why not put SQL in components? UI can change without changing persistence rules. What is not implemented? Payments, student eligibility verification beyond a confirmed institutional Google email, moderation and production rate limiting. Classroom sign-in is a demo selector, not secure authentication.
