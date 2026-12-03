# Manual acceptance before sharing a hosted deployment

Use two confirmed `@thapar.edu` Google accounts in separate browser profiles. The local classroom checks have already been run; these steps verify the external services.

1. Confirm Supabase migrations applied in order; inspect the eight public tables, private `listing-photos` bucket, RLS policies and seed choice.
2. On the deployed Vercel URL, sign in with account A, choose a hostel and enter the matching campus email, reload and confirm the dashboard still shows that profile. Sign out and sign back in. Try a non-campus account and confirm the database denies entry.
3. A creates a priced listing with a JPEG/PNG/WebP photo. Reload its detail page and confirm the image displays. Edit price, replace the photo, reload and confirm the new image and price. Try a spoofed file and confirm rejection.
4. B searches using keyword, category, hostel and maximum INR price. Confirm the new item appears only when it meets all filters.
5. B posts a request with that category and budget. Confirm the matching listing appears. Mark the item sold and confirm the match disappears after refresh.
6. B contacts A on a new available listing. Send a message from each account and verify receipt without reload, then reload both and verify history. A third account must not read or write that conversation.
7. A marks a sale Sold and an exchange Exchanged. Reload and check dashboard Completed and Market statistics. Test request fulfilment and reopening.
8. Inspect `/`, `/browse`, `/sell`, `/requests`, `/messages`, `/dashboard` at 375 px, 768 px and desktop width for clipped controls and horizontal page scrolling.
9. Check Vercel logs, Supabase Auth logs and browser console for errors. Redeploy after any public environment variable change.
