# Guidepost

Guidepost is an illustrative agentic learning manager. It shows where an employee is on onboarding, what evidence is still missing, and when a manager should decide.

Sample people only. Voice is spoken by the browser. Replies are scored on this device against a rubric. There is no live language model and no connection to another product.

## Run

Node 20 or newer:

```bash
cd ramp
npm install
npm run dev
```

Open the URL Vite prints. The manager Command Centre is the start. Employee → Voice practice runs the mock voice session.

If `node -v` is below 20, this machine also has Node 20 here:

`C:\Users\vishal.pandey\AppData\Local\Microsoft\WinGet\Packages\OpenJS.NodeJS.20_Microsoft.Winget.Source_8wekyb3d8bbwe\node-v20.20.2-win-x64`

Put that folder first on PATH, then run `npm run dev`.

Reset sample data is at the bottom of the sidebar. Data stays in this browser until you reset it.

## Share one file

`guidepost.html` is the whole app in a single file. Send that file. The other person opens it in a browser. Nothing to install, and their data stays in that browser.

Regenerate it from this folder:

```bash
npm run build:share
```
