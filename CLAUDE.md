# Apex Flow Technologies: Workspace Context & Operational Guidelines

## Executive Summary & Philosophy
Apex Flow Technologies is a lean, highly efficient CRM consultancy and process automation agency. 
Our core technical philosophy is **maximum output with minimum software bloat**. We deliberately avoid over-engineered architectures, unnecessary middleware, or redundant SaaS subscriptions.

---

## Authorized Tech Stack & System Architecture

### 1. Core Operating Systems
* **Salesforce (Partner / Core Hub):** Official partner hub, primary client database, and core operational CRM.
* **HubSpot (Marketing Engine):** Dedicated strictly to inbound email marketing campaigns, list management, and form notifications.
* **Google Workspace (`apexflowspace.com`):** Primary domain email host (`jeffrey@apexflowspace.com`) and daily business communications.
* **GitHub & Claude Code:** Version control, cloud execution, repository management, and autonomous development.

### 2. Form & Lead Capture Architecture
The site is static HTML/CSS/JS served from `apexflowspace.com` (see `CNAME`). There is no backend server. All form logic lives in `js/main.js`, with the destination IDs as constants at the top of the file.

Every form sends each submission straight from the browser to Salesforce and HubSpot. Salesforce is the hub: its automations (Flows) create and update the ClickUp tasks. There is no Google Sheet log. The only Apps Script left saves careers resumes to Google Drive.

1. **Salesforce Web-to-Lead (CRM of record):**
   * Org: Apex Flow Technologies, Enterprise Edition, org ID `00Dd3000009jvOL` (constant `SALESFORCE_ORG_ID`).
   * Endpoint: `https://webto.salesforce.com/servlet/servlet.WebToLead?encoding=UTF-8`, sent as a hidden form POST into a hidden iframe (`#sf-w2l-target`) because Web-to-Lead returns no CORS headers. Fire-and-forget; it must never block the visitor.
   * Standard fields: `first_name`, `last_name`, `email`, `phone`, `company`, `industry`, `description`, `lead_source` = `Web`, `retURL`.
   * Custom Lead fields: `Team_Size__c` (text), `Service_Interest__c` (picklist), `Web_Source__c` (picklist: Contact Form, Clarity Session Landing Page, Resource Download, Newsletter, Careers), clarity answers `Current_Setup__c` (values joined with `;`) and `Biggest_Bottleneck__c`, and careers fields `Careers_Role__c`, `Careers_Portfolio_URL__c`, `Careers_Resume_URL__c`, `Careers_Earliest_Start__c`. The permission set "Apex Flow Lead Fields" grants access to them.
   * `Persona__c` is a formula field calculated in Salesforce from Industry (Real Estate = Dynamic Dapo, Financial Services = Careful Chioma, any other industry = Other/Unclassified). The website never sends it.
2. **HubSpot (marketing engine):** account `149687015` (hello@apexflowspace.com, free plan, EU data centre). Submissions use the public Forms Submission API on the EU host: `https://api-eu1.hsforms.com/submissions/v3/integration/submit/{portal}/{formGuid}` (`HUBSPOT_SUBMIT_HOST`). The global `api.hsforms.com` host does not work for this account.
   * Each website form has its own HubSpot form (created through the HubSpot Forms API), with fields that match the website one-to-one:

     | HubSpot form | Constant | Form ID | HubSpot properties |
     |---|---|---|---|
     | Website Strategy Calls | `HUBSPOT_FORM_STRATEGY_CALLS` | `bac3661d-f083-41b6-8f96-e52249e04f82` | `firstname`, `lastname`, `email`, `company`, `team_size`, `industry`, `what_are_you_looking_for`, `tell_us_about_your_current_pipeline` |
     | Website Clarity Sessions | `HUBSPOT_FORM_CLARITY_SESSIONS` | `3a9b4e27-aa6a-4609-9c38-3103d50e7a7c` | `firstname`, `lastname`, `email`, `company`, `current_setup` (checkboxes, values joined with `;`), `biggest_bottleneck` |
     | Website Newsletter | `HUBSPOT_FORM_NEWSLETTER` | `284ca014-0dfe-4a6d-9930-d15ebf8c78b2` | `firstname`, `lastname`, `email` |
     | Website Toolkit Downloads | `HUBSPOT_FORM_TOOLKIT` | `ec0ec2d0-d252-4bac-a26a-dbb115f8aef0` | `firstname`, `lastname`, `email` (HubSpot's follow-up email on this form delivers the toolkit link) |
     | Website Careers | `HUBSPOT_FORM_CAREERS` | `842b23fd-9386-4d40-80ca-0d0872265959` | `firstname`, `lastname`, `email`, `phone` |

   * Dropdown and checkbox values sent by the website must match the HubSpot property options exactly, or HubSpot drops them. Change both together.
   * The newsletter only shows "You're subscribed" after HubSpot accepts the sign-up. Other forms never wait on HubSpot before confirming. Every outside request has a time limit (`fetchWithTimeout`).
3. **ClickUp (task boards, fed by Salesforce):** the website never talks to ClickUp. Salesforce Flows call the ClickUp API through the Named Credential `ClickUp_API` (External Credential `ClickUp`, which holds the ClickUp key; permission set "ClickUp Callout Access") and the External Service `ClickUp` (actions `createTask`, `updateTask`, `setLabelsField`, `getWorkspaces`). Each synced record stores `ClickUp_Task_Id__c` and a `ClickUp_Task_URL__c` link. The sync is one way: change stages and statuses in Salesforce, not ClickUp.
   * **Leads: Website Lead to ClickUp** sends Contact Form and Clarity Session leads to **AFT WORKFLOW > Growth & Marketing > Lead Generation** (`1200440000036776`), status `new lead`, with Email, Company, Web Source, Team Size, Industry, Service Interest, Current Pipeline, Current Setup (labels), Biggest Bottleneck and Persona fields. Dropdown values are matched by exact text to ClickUp option IDs inside the Flow; change both together. Blank answers are skipped.
   * **Hiring: Careers Lead to Job Application** turns a Careers lead into a `Job_Application__c` (linked to the `Open_Role__c` with the same name), then deletes the lead.
   * **Hiring: Hired Applicant to Employee** creates the `Employee__c` record when an application's Stage becomes Hired.
   * **ClickUp Sync** Flows (one "new records" and one "changes" Flow per object) keep the internal **People** lists in step: Job Applications, Employees (due date = contract end), Access & Equipment, Time Off (leave dates) and Reviews (due date = review date).
   * Rule for these Flows: make every ClickUp call before any record update in the same run. Salesforce refuses a callout after uncommitted changes.
4. **Google Apps Script (resumes only):** the careers form's `action` URL runs `integrations/apps-script/careers-resume.gs`. It saves the resume in Google Drive > Careers and returns `{"result":"success","fileUrl":...}`; the website then sends the Drive link to Salesforce as `Careers_Resume_URL__c`. Sent with `fetch()` as a raw JSON body with `Content-Type: text/plain;charset=utf-8` so it stays a CORS "simple request" (Apps Script cannot answer a preflight). Do not change it to `application/json`. If the upload fails, the application is still sent and the applicant is asked to email the resume.

5. **Click tracking (Supabase, anonymous):** project `apex-flow-analytics` (ref `cnoxbpgsicdllxuiglkt`, London `eu-west-2`, org Apex Flow Technologies), table `public.click_events`. `js/main.js` (`ANALYTICS_URL`, `ANALYTICS_KEY`) sends one `page_view` per page and a `click` for links, buttons and `[data-track]` elements (inside forms only the submit button). It records page, label, target, `is_cta`, referrer host, UTM tags, device type and a per-tab random `session_id` (sessionStorage, no cookies). Never send names, emails, IPs or form answers. It only runs on `apexflowspace.com` and skips Do Not Track / Global Privacy Control. The publishable key may only INSERT (column grants plus an RLS insert policy); nobody can read with it. Add `data-track="Label"` to an element to name it in reports. The privacy policy (`privacy.html` sections 2, 3, 5, 7, 8) describes this; update it if the tracker changes.

6. **Website chat assistant:** `js/chat.js` (loaded by `main.js` on every page) shows the "Ask Ade" chat (Ade, Apex Flow's AI guide, drawn as a friendly ape in brand colours: `assets/brand/ape-assistant.svg`; he always says he is AI) that posts the conversation to the Supabase Edge Function `chat` (source in `supabase/functions/chat/index.ts`; deploy changes with the Supabase MCP `deploy_edge_function`, `verify_jwt` false). The function holds the Apex Flow knowledge base as its system prompt, calls Claude (`claude-haiku-5-5`, low effort, prompt caching; the server-side refusal fallback is only sent for non-Haiku models) with the Supabase secret `ANTHROPIC_API_KEY`, and only answers requests from `apexflowspace.com`. Limits: 30 messages per visitor per hour and 100 per day in total (secrets `CHAT_PER_IP_PER_HOUR`, `CHAT_DAILY_LIMIT`; `CHAT_MODEL` overrides the model). Counters live in `public.chat_usage` (hashed IP, no message text). Conversations are never stored. Billing is pay-as-you-go Anthropic API credit (not covered by the Claude Pro plan). It sends visitors to the Clarity Session and contact forms instead of collecting details in chat. When prices, services or contact details change on the site, update the system prompt and redeploy.

**Scheduled AI agents (Claude scheduled tasks, Africa/Lagos time):** Sales: Daily Lead Triage (weekdays 07:47; scores Web leads, sets blank Lead `Rating`, drafts replies), Sales: Stale Lead Follow-ups (Tue/Thu 08:13), Marketing: Weekly Report (Mon 07:22; HubSpot, Salesforce and `click_events`), Marketing: Content Drafts (Wed 09:41), Sales: Call Prep Briefs (weekdays 07:33; Calendar meetings to briefs), Sales: After-Call Follow-up (weekdays 18:17; recap and quote drafts, proposes but never makes CRM changes), Ops: Form Watchdog (daily 20:23; compares submit-button clicks in `click_events` with Salesforce, HubSpot and ClickUp, and alerts on a mismatch, so keep submit button labels in its prompt in step), Client: Monthly Retainer Health Check (1st of month 08:37), Ops: Weekly Salesforce Tidy-up (Fri 11:19, read only). Connectors are attached per task on claude.ai (Routines). They only create Gmail drafts (in the hello@ mailbox; jeffrey@ is an alias) and never send or publish. Renaming fields above breaks their prompts too.

| Form | Page | Salesforce `Web_Source__c` | HubSpot form | ClickUp (via Salesforce) |
|---|---|---|---|---|
| Strategy call (`#contact-form`) | `contact.html` | Contact Form | Website Strategy Calls | Lead Generation task |
| Clarity session (`#clarity-form`), then Calendly | `clarity-session.html` | Clarity Session Landing Page | Website Clarity Sessions | Lead Generation task |
| Toolkit download (`#toolkit-form`) | `toolkit.html` | Resource Download | Website Toolkit Downloads | No |
| Newsletter (`#newsletter-form`) | footer of most pages | Newsletter | Website Newsletter | No |
| Careers (`#careers-form`) | `careers.html` | Careers (becomes a Job Application) | Website Careers | People > Job Applications task |

**Names:** every form has separate First name and Last name boxes, both required, sent to Salesforce and HubSpot as separate fields.

**Spam protection:** every form has its own Google reCAPTCHA v2 checkbox (site key `6LcRoLwtAAAAAHCXtfp3DCciyOM0YSAqbrWJXOzi`). Pages can hold two widgets, so the code reads the widget inside each form (`captchaFor_`), never the page's first one. `SALESFORCE_CAPTCHA_ENABLED` stays `false` and "Require reCAPTCHA Verification" stays off in Salesforce Web-to-Lead settings: the org silently drops leads that carry `captcha_settings` it doesn't expect.

---

## Developer Guardrails for Claude Code

When writing code, building frontend components, or modifying configuration files for this project, always adhere to the following strict rules:

1. **Keep It Lightweight:** 
   * Do not introduce heavy frameworks (like React, Next.js, or complex backend node servers) unless explicitly requested. 
   * Default to clean HTML, CSS, vanilla JavaScript, or lightweight static generation.

2. **Strict Form Mapping:**
   * Never alter or strip field `name=""` attributes on form inputs. The strategy call form uses these exact, case-sensitive names:
     * `First name`
     * `Last name`
     * `Work email`
     * `Company`
     * `Team size`
     * `Industry`
     * `What are you looking for?`
     * `Tell us about your current pipeline`
   * Never rename the HubSpot property names, the Salesforce Web-to-Lead field names, or the careers resume script's JSON keys listed above. HubSpot contacts, Salesforce lead fields and the ClickUp Flows depend on them.
   * Industry dropdown values are the real industry names (`Real Estate`, `Financial Services`, `Other`). Buyer personas (Dynamic Dapo, Careful Chioma, Other/Unclassified) are internal only: never put them in website code, copy, or page source. Salesforce works them out from Industry.

3. **No Em Dashes & Clean Deliverables:**
   * Do not use em dashes (`—`) in user-facing copy, automated email responses, or documentation text.
   * Provide direct copy-pasteable code blocks without placeholder code truncation (`// ... rest of code`).

4. **DNS & Email Safety:**
   * All form components and scripts must operate securely under HTTPS.
   * Ensure any programmatic email triggers respect SPF/DKIM authentication rules for `apexflowspace.com`.

---

## Common Workflow Commands

```bash
# Initialize git repository (if starting fresh)
git init

# Add all files and commit
git add .
git commit -m "feat: setup apex flow lean stack foundation"

# Push updates to main GitHub repository
git push origin main
```
