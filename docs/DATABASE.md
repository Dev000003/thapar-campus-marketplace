# Thapar Campus Marketplace database

The application owns eight tables in the PostgreSQL public schema. Supabase supplies identity, sessions, file metadata and change delivery. Open Market statistics in the app or run the read-only examples in `docs/academic-queries.sql` in Supabase Studio.

## Relationships

| Table | Primary key | Foreign keys and purpose |
|---|---|---|
| hostels | code | One row per residence or block. Name is unique. Students select its stable code. |
| students | id | hostel_code → hostels. auth_user_id → auth.users, unique. college_id is also unique. A demo profile can exist before its login is provisioned. |
| categories | slug | Unique name and display position. Both listings and requests use this lookup. |
| listings | id | seller_id → students, category_slug → categories. Holds condition, sale or exchange terms, current status, timestamps and the active cover photo path. |
| requests | id | requester_id → students, category_slug → categories. Stores a maximum INR budget or an open budget. |
| conversations | id | started_by → students. A live thread refers to one listing or one request. After a listing is deleted, the original title supplies the archived context. |
| conversation_members | (conversation_id, student_id) | Links a conversation to its two students. The composite primary key prevents duplicate membership. |
| messages | id | (conversation_id, sender_id) → conversation_members. Every sender must belong to the specified conversation. |

A student can own many listings and requests. A listing or request can receive enquiries from several students. Each enquiry has exactly two members. Reopening the same post with the same initiating student returns the existing thread. The RPC inserts the thread and its two members in one transaction. The app grants write access to conversation membership through that RPC.

## Normalization

Each post stores one category key and one owner key. Names of categories and hostels are maintained in their lookup tables. A student’s current hostel is joined through the student record, so a move updates the display of that student’s listings. Each message is a separate row. Additional photos are separate objects in Supabase Storage. One cover path identifies the currently published gallery.

These relationships meet 1NF and remove partial and transitive dependencies in the main entities. The membership table represents a many-to-many relationship without repeating student details. Two deliberate exceptions support the UI and audit trail. The database stamps the owner’s demo flag onto posts at creation. It also keeps a title snapshot when deleting a post that already has conversations. Reporting totals and averages are computed by views.

## Constraints and indexes

- **Identity.** Full name, a matching verified `@thapar.edu` address and a valid hostel are required for hosted accounts. The internal college ID is generated for new profiles and remains unique for schema compatibility. Only a student’s own account RPC exposes their email and college ID. The campus directory exposes the display name, hostel, public student ID and demo label.
- **Price and exchange terms.** A sale has an integer INR price from 1 through 10,000,000. An exchange specifies the desired item. A request budget can be open or a positive amount.
- **Ownership.** Browser clients receive column-specific grants. PostgreSQL derives owners and senders from the current session. RLS limits writes to owned posts and reads of conversations or messages to participants.
- **Indexes.** B-tree indexes cover seller, hostel, category, list status, asking price and thread chronology. Partial unique indexes enforce one thread per initiating student and post. A GIN expression index supports English full-text search. PostgreSQL may choose a sequential scan on the small demo fixture.
- **Photos.** A private bucket checks the uploader’s student folder. Each replacement creates a new gallery folder. Switching the cover publishes that gallery in the listing update. A signed URL remains usable until its one-hour expiry. New reads by other students require a currently published gallery.
- **Dates and conflicts.** Defaults stamp creation times. Update triggers record `updated_at` and increment the post revision. Editors send the version they opened. A stale update is rejected and can be retried after refresh.

## Transactions, deletion and messages

The dashboard calls `set_listing_status(id, expected_status, new_status)`. PostgreSQL locks the row with `FOR UPDATE`, verifies the owner and expected state, changes the status and stamps the completion time atomically. Sale listings accept Sold and exchange listings accept Exchanged. Either can be Available or Reserved. Reopening a completed listing clears its completion timestamp.

Deleting a listing is an actual SQL DELETE. A database trigger detaches existing conversations and records the listing title before removal. Their two participants retain their message history. Photo cleanup then runs through the Storage API. File storage and PostgreSQL have separate transactions. A failed file cleanup can leave an unreferenced object visible to the uploader; other students cannot obtain a new signed URL for that gallery.

Supabase publishes committed message inserts through the `supabase_realtime` publication. The client subscribes to changes, reads history in chronological order, refreshes after reconnecting and deduplicates retried submissions by message ID. The local classroom uses PostgreSQL notifications and server-sent events to deliver the same change to its two participants.

## Request matching and statistics

A match must be available, come from another student and share the requested category. A set budget requires a priced item at or below that amount. A request with an open budget can also match exchange listings. PostgreSQL extracts meaningful words from the request title and compares word stems with listing titles and descriptions. When the title contains only generic words, category and budget determine the result. Results prioritize keyword overlap, then asking price. The initial ₹500 scientific-calculator request matches a ₹450 listing.

The statistics screen reads three security-invoker views. Hostel and category totals use left joins so empty groups still appear. Average price is the arithmetic mean of asking prices on sale listings; exchange prices are null. Sold and Exchanged totals count current completed listings. These figures describe posts and seller-reported completions. The project does not collect payments or store negotiated prices.

## Five-minute practical demonstration

1. Register a fictional classroom profile with a demo `@thapar.edu` address, name and hostel. The local classroom does not verify address ownership. Create a priced listing and upload a photo.
2. Open a second browser profile with a different fictional campus address. Search by category, hostel and price; post a matching request and follow the result to the listing.
3. Contact the seller and send a message. In the first browser, open Messages and reply. Reload both views to confirm persistence.
4. In the seller dashboard, mark the listing Sold; create an exchange listing and mark it Exchanged. Show the Completed tab and Market statistics. Delete the test listing from Dashboard → Listings; prior conversations retain their history.
5. Run `docs/academic-queries.sql` to demonstrate joins, aggregates, search, constraints and window functions.
