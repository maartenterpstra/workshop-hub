# Make the new PDF pop-up reach the committee page

## What the answer shows
A pop-up showing only an ID like `41ab126b-…` and an "Open" button you can't click is the screen Chrome shows when it refuses to display a PDF inside a page. The ID is the temporary name of the downloaded file. That screen only comes from the old pop-up. The new one draws the pages itself and never shows it. So the page you're using is still running the old version: either the live site (aiinrt.org), which hasn't been published since the fix, or a preview tab that hasn't reloaded.

## Steps
1. Publish the app so the live site gets the new pop-up.
2. Reload the committee page (on a phone, close the tab and open it again).
3. Open one abstract. You should now see the pages, with Zoom, "Download" and "Open in new tab" buttons above them.
4. If it still shows the ID screen after publishing and reloading, I'll sign in with a test committee account, reproduce it in a browser, and fix what that shows.

## Technical details
- The fix is already in `src/components/PdfViewerDialog.tsx` (pdfjs-dist canvases, no iframe), and the build passed.
- Step 4 would check, with Playwright, that `data-testid="pdf-pages"` contains page canvases.
