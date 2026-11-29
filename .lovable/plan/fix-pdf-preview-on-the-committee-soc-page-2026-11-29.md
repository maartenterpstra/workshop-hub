# Fix PDF preview on the committee (SOC) page

## What I checked
- All 26 abstracts have their PDF saved in storage, and committee members and admins are allowed to read them. So the files and access are fine.
- The page downloads the PDF, removes hidden author info, then shows it with the browser's built-in PDF viewer inside the pop-up.
- No errors were recorded from the preview, so the download likely works and the browser refuses to display it.

## Likely cause (to confirm first)
The built-in browser PDF viewer often won't run inside an embedded frame: Chrome blocks it inside the Lovable preview, and phones and Safari show a blank area or only the first page. When that happens you see an empty box or a "blocked" message, with no error.

## Fix
1. Reproduce it with an admin account in the preview and on the live site to confirm this cause.
2. Draw the PDF pages directly into the pop-up instead of using the browser's viewer, so it works the same in every browser, phone and the preview. You scroll through all pages, with zoom in and out.
3. Keep the "Download" button. Add an "Open in new tab" button as a backup.
4. Show a clear message and the download button if a page can't be drawn.
5. The reviewer page uses the same pop-up, so it gets the fix too.

## Technical details
- `src/components/PdfViewerDialog.tsx`: replace the `<iframe src=blob:>` with rendering through `pdfjs-dist` (worker loaded via Vite `?url`) to `<canvas>` elements, one per page, scaled to the dialog width. Keep `stripPdfMetadata` before rendering. Add a try/catch around render with a fallback message.
- Check: a Playwright script signs in as admin, opens /soc, clicks "Open PDF" and checks that a page canvas appears.
