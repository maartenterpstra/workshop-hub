# LinkedIn post: abstract submission stats and a call to register

## What you get (saved in your Files, nothing changes on the website)

1. **Submissions over time** (PNG, square 1080×1080, made for LinkedIn): one bar per day showing new abstracts, with a line for the running total. The x-axis counts down in days to the deadline (−30 … 0 = 1 December 12:00), and the final total is shown in large type.
2. **Sessions pie chart** (PNG, 1080×1080): the share of abstracts in each primary session, with the number and percentage on each slice, using UMC Utrecht blue and Princess Máxima orange.
3. **LinkedIn post text** (in English) that:
  - thanks authors for the record number of abstracts and gives the total. Make also a funny reminder that this is the first time we organize in this form, so it would be whatever numbe rit is a recod, still the acceptanbce ration is 1/3 abstrac
  - says decisions come around 17 December 2026
  - asks people to register now, because the room has fewer than 200 seats
  - says authors invited to present after acceptance keep a reserved seat until January to secure their talk
  - links to the registration page with a tracked link, and mentions the NVKF accreditation and the phiRO special issue

## Technical details

- Data: one read-only query on `abstracts` (created_at, topic_id → topics.name). It excludes the demo abstract and withdrawn abstracts. The original session is used, not any session the committee moved it to.
- The time axis uses Amsterdam time, and the deadline comes from the site's date config.
- Charts made with Python matplotlib in the site's palette, saved to /mnt/documents/linkedin/ along with post.md.
- Tracked link: [https://aiinrt.org/registration?utm_source=linkedin&utm_medium=social&utm_campaign=submission_closed](https://aiinrt.org/registration?utm_source=linkedin&utm_medium=social&utm_campaign=submission_closed)

## Open point

- The month the reserved seat ends: "until January" is used as written. Give the exact date if you want one in the post.