# Framepick

Responsive, photo-first selection app for mobile and desktop. Swipe left to pass, down to hold, and right to keep. Includes animated cards, undo, exact original filenames, an editable selected-photo gallery, large previews, and confirmed TXT / HTML filename exports.

## Local use
Open `public/index.html` and select local files or a downloaded folder. Images stay on your device and are displayed without compression, cropping, or conversion. Choices are saved in the current browser; reselect the same files after reopening.

## Netlify deployment
Import this GitHub repository into Netlify. The checked-in `netlify.toml` sets `public` as the publish directory and `netlify/functions` as the functions directory. No build command is needed.

For Google Drive import:
1. Enable Google Drive API in a Google Cloud project and create an API key restricted to Google Drive API.
2. Add `GOOGLE_DRIVE_API_KEY` in Netlify environment variables with Functions scope. Never commit the key.
3. Redeploy after setting the variable.
4. Share the Drive folder and its photos as **Anyone with the link / Viewer**.
5. Open Google Drive in the app, paste a folder link, browse subfolders, and load the photos directly inside the chosen folder.

Private folders need OAuth, which is not implemented. Single-photo Drive links are not yet supported. Drive import cannot run from a `file://` page and needs the deployed server functions. Original image streaming is subject to Google and hosting limits.

## Development
Node 18+ is required. `npm run dev` launches Netlify CLI through npx. `npm run check` checks syntax. No frontend dependencies or build step are required. Browser APIs provide animations and honor reduced-motion preferences.

## Verification
Syntax checks and mocked Drive pagination, folder separation, exact filename, and image streaming checks passed during development. Local file import, hold, undo, keep, selected gallery opening, and mobile layout were checked in the browser. Live Drive import and production deployment require the configured API key and remain unverified.

Developed with love by preevind.