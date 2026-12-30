# Rover-Dashboard

A small Next.js app for the Web Marketing team, now part of the Overseer monorepo. It is served at `/dashboard` on the Overseer domain, behind the shared Overseer password. The Trello client lives in `packages/trello` and the Apps Script client (and `Code.gs`) in `packages/drive`.

- **Clients:** the home page has a card for each client, with a Client or Prospect tag and the number of active projects. A client has a name, website, contacts and notes, and holds its projects. Search and filters also look through the projects, and show the clients that have a match. Renaming a client changes only the dashboard: its Drive folder and brief keep the first name.
- **New client / New project:** the button adds a client, and its arrow also has New project, which asks for the client first. A new client can be saved with or without a first project. A project has a name, status, Monthly retainer tag, dates, website (empty means the client's own), team and services. Every project gets the **General** task list, and each service (**Website, Design, SEO, GHL**, or a category you add in Settings) adds its own list. Adding a service later, in the project settings, adds its list too. Taking one off changes only the tag, so no tasks are lost. Each list has an owner, and you can edit its to-do list before you create the project. Click **Add a custom list** for a one-off list, and tick **Save to library** to reuse it on future projects.
- **Project status:** Active, Prospect, On hold or Done, changed at the top of the project. Done asks first when there are open tasks, and leaves them and their Trello cards as they are. Setting a prospect's project to Active means they signed: the client's tag changes and their folder leaves `_prospects`. A signed client can have Prospect projects too.
- **Import project (on a client):** for finished work that already has a Drive folder. It links the folder and starts as Done, with no tasks, and changes nothing in Drive or Trello.
- **Projects from before clients** are listed under "No client yet" on the home page. Edit one to pick its client, or delete it.
- **Three dots on a project card:** **Edit** changes the name, client, status, services, website and dates. Renaming a project changes only the dashboard: its Drive folder, brief tab and cards already in Trello keep the old name. **Delete** asks first, then hides the project and keeps its record in the data file. Nothing in Drive or Trello changes, and there is no button to bring it back yet.
- **Google Drive:** every client has one folder, in My Drive or a shared drive (set in Settings), with a `Brand` folder and a folder for each project inside. Each new project gets `<YYYY-MM Name>` with the same set of folders, whatever the service. Clients who haven't signed yet wait in `_prospects`, and their folder moves out with the same links when they sign. The client's folder is made as soon as the client is saved. If Drive has a problem, the client is saved anyway and their page has **Create Drive folder** to try again, which also works for clients from before this. A folder with the same name is used if there is one, and capitals and extra spaces don't matter. Scans are saved in `02 Research and audits` (Supertool) and `05 QA` (Seekr). The layout is set in `packages/dashboard-kit/src/drive-folders.js`. Folders from before this layout stay as they are.
- **Project view:** click a project to see all its tasks grouped by category. Tick a task to mark it done, rename, delete or add tasks. **Add a list to this project** adds a library list or a new custom list later. **Save to library** on a list makes it reusable (or updates the library copy).
- **Project brief:** each client has one Google Doc, with tabs for the client, logins and links, and a tab for every project with Overview, Goals, Team and scope, Service details and Notes under it. On a project, click **Create project brief**, fill in the short form and click **Create brief**. A client who already has a brief gets a new project tab instead of a second doc. The doc is named `<Client> - Client brief`. It can also be started before there is a project, with **Create client brief** on the client's page, which becomes **See client brief** once the doc exists. Details the dashboard knows are filled in, marked with a purple star, and can be changed. A change stays in the brief, and the dashboard then asks which changes to also save on the project. After that the team edits the doc, and the dashboard only adds to it: **Add to brief** beside a project note copies it to the Notes tab. The doc is saved at the top of the client's own folder: in the Drive parent folder for signed clients, or in `_prospects` there for prospects. The folder is made if it is missing. The form and tabs are set in `config/brief.js`. A half-filled form is kept in your browser only.
- **Monthly retainers:** tick **Monthly retainer** on a project and pick the lists that repeat, from any list in Settings, each with an owner. **Add month** then adds that month's tasks, a folder such as `2027-01 January` in the project's Drive folder, and a month tab under the project in the client's brief. Without a brief or Drive folder those are skipped, and the month has a button to add them later. Months are tabs on the project, newest first. Adding the same month again changes nothing. Edits to a list in Settings apply from the next month you add. **Remove month** deletes its tasks and their Trello cards, and leaves the folder and brief tab. A bar on every dashboard screen asks for the next month from 3 days before it starts (the Friday before when that is a weekend), for active retainers that don't have it. The rules are in `lib/months.js`.
- **Trello:** nothing goes to Trello until you click **Add to Trello** on a task (or **Add all** for a category). The card goes into the board's **Backlog** list, titled `Client - Project - Category | Task`, or `Client - Project - Category | Jan 2027 - Task` for a monthly task. Ticking a task also completes its Trello card, and completing the card in Trello marks the task done here. Deleting a task here also deletes its Trello card for good. Cards archived in Trello show as "Archived in Trello" and are not changed.
- **Progress:** per category and per project, from the ticked tasks.
- **Workload:** per person, active projects and prospects, categories owned and open tasks.
- **Settings page:** team, task categories and checklists, and the Drive location.
- **Editing checklists (Settings, Checklists tab):** add, rename, move or delete the items of any list. A new item is also added, not ticked, to every project that uses the list and isn't done, and nothing goes to Trello. A deleted or renamed item only affects new projects. **Save settings** shows what will change first. To bring one project fully up to date, use **Remove list** on the project (this deletes its tasks and their Trello cards) and add the list again. General can't be removed.
- **Access:** the shared Overseer password (one sign in for every app). No accounts.

There is no database. The dashboard's data (settings, clients, projects and tasks) lives in one private file in your Google Drive, `Rover Dashboard Data (do not delete).json`, managed by your Apps Script. The Trello board only gets the cards you send.

![Clients](docs/projects.png)

## Cost

Everything here can run free:
- **Trello API:** included with Trello, including the Free plan. Limits are 100 requests per 10 seconds per token, which this app stays under. See [Trello rate limits](https://developer.atlassian.com/cloud/trello/guides/rest-api/rate-limits/).
- **Google Apps Script:** free with any Google account.
- **Hosting on Netlify Free:** Netlify says the Free plan can be used for commercial projects ([Netlify Free plan](https://www.netlify.com/blog/introducing-netlify-free-plan/)). It includes 125,000 function calls a month, far more than a 5-person team needs.
- **Vercel:** works too, but the free Hobby plan is for personal, non-commercial use ([Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines)), so a business tool would need Vercel Pro.

## Trello Backlog list

Your board needs an open list called **Backlog** (set `TRELLO_LIST_NAME` to use another name). Cards can be moved to any list afterwards; the project view shows which list each card is in now.

## Setup (about 30 minutes, once)

### 1. Trello API key and token (free)
1. Go to the Trello Power-Up admin portal: https://trello.com/power-ups/admin
2. Create a new Power-Up or integration (any name, e.g. "Project Dashboard") in your workspace.
3. Open it, go to **Authorization > Trello Auth**, and click **Generate a new Trello Auth API key for this app**. Copy it: this is `TRELLO_KEY`. (Skip OAuth 2.0; this app uses one key and token for the whole team.)
4. On the same page, click the **Token** link to authorize your account, then copy the token: this is `TRELLO_TOKEN`.
5. Board id: open your shared board. The URL looks like `https://trello.com/b/AbC123xY/board-name`. The part after `/b/` (here `AbC123xY`) is `TRELLO_BOARD_ID`.

The token acts as your Trello account, so keep it secret. Put it only in `.env.local` on your computer and in your host's environment variables. Never in the code or in chat.

### 2. Google Apps Script (free, required)
This creates project folders and stores the dashboard's settings and project details in a private file in your Drive, all as your own Google account. No Google Cloud setup is needed.
1. Go to https://script.google.com, click **New project**, and paste in `packages/drive/apps-script/Code.gs`.
2. Set `SECRET` at the top to a long random string.
3. Where project folders go is set on the dashboard's **Settings** page (paste a shared drive or folder link). Your Google account needs permission to add files there.
4. Click **+** beside **Services**, pick **Google Docs API** and click **Add**. Then pick `checkBriefSetup` in the bar at the top, click **Run** and allow access. The log should end with "All set". This is needed for project briefs.
5. Click **Deploy > New deployment**, choose type **Web app**, set **Execute as: Me** and **Who has access: Anyone**, then **Deploy** and approve the permissions.
6. Copy the **Web app URL** (ends in `/exec`): this is `DRIVE_SCRIPT_URL`. The secret you set is `DRIVE_SECRET`.

If you change the script later, use **Deploy > Manage deployments > Edit > Version: New version** so the URL stays the same.


### 3. Run it and put it online
See the Overseer README at the repo root: `pnpm dev` runs every app locally, and each app is its own Vercel project (this one with Root Directory `apps/dashboard`). Add these environment variables to the dashboard's Vercel project:

| Name | Value |
|---|---|
| `OVERSEER_PASSWORD`, `AUTH_SECRET` | Same values as the other Overseer apps |
| `TRELLO_KEY` | From step 1 |
| `TRELLO_TOKEN` | From step 1 |
| `TRELLO_BOARD_ID` | From step 1 |
| `DRIVE_SCRIPT_URL` | From step 2 |
| `DRIVE_SECRET` | From step 2 |
| `TRELLO_LIST_NAME` | Optional, defaults to `Backlog` |
| `OVERSEER_URL` | The home app's address, for links in alerts and the login page |
| `CRON_SECRET` | Only for Google Chat alerts: 16 or more random letters and numbers |

## Google Chat alerts (optional)

One-way messages to one Google Chat space: a reminder before a new month for retainers without it, and a message when a
project reaches 100% (in work hours), plus your own recurring messages. Paste the space's webhook link in **Settings > Space Alerts**; the steps are on that screen, and so are the texts and times. The link
is a secret, so it is saved in the private data file in Drive and never shown again.

Vercel calls `/dashboard/api/cron/alerts` every 30 minutes (`vercel.json`), so alerts go out even when nobody opens the
dashboard. That needs `CRON_SECRET`, and only runs on the production deployment ([Vercel docs](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs)).
