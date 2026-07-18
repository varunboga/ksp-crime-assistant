\# KSP Crime Database Assistant



\*\*Team DuoDynamos\*\* — Datathon 2026 (Karnataka State Police)

\*\*Problem Statement:\*\* Intelligent Conversational AI for the KSP Crime Database



\## Overview



A conversational AI assistant that lets police officers query the KSP crime

database in plain English — no SQL knowledge required. Every answer shows the

exact database query used and the source case records, so nothing is guessed

or hallucinated.



\*\*Live demo:\*\* https://ksp-crime-assistant-60078444051.development.catalystserverless.in/app/index.html



\## Key Features



\- \*\*Natural language to query\*\* — ask questions like "How many chain snatching cases were reported in Whitefield?"

\- \*\*Verifiable answers\*\* — every response includes the exact ZCQL query used and matching case records

\- \*\*Guardrails\*\* — only SELECT queries are ever generated and executed; out-of-scope questions are declined, not hallucinated

\- \*\*Built entirely on Zoho Catalyst\*\* — Functions (Basic I/O), Data Store, and a React client, all deployed on the platform



\## Architecture

React Chat UI  →  Catalyst Function (Basic I/O)  →  LLM (NL → ZCQL)  →  Guardrail validation  →  Catalyst Data Store (ZCQL)



\## Tech Stack



\- \*\*Frontend:\*\* React (Create React App)

\- \*\*Backend:\*\* Zoho Catalyst Functions (Node.js 24, Basic I/O)

\- \*\*Database:\*\* Zoho Catalyst Data Store (ZCQL)

\- \*\*AI:\*\* Google Gemini API (`gemini-2.0-flash-001` / Gemma fallback) for natural-language-to-query translation

\- \*\*Deployment:\*\* Zoho Catalyst (Serverless + Web Client)



\## Project Structure

KSP/

├── functions/

│   └── ksp\_crime\_assistant\_function/

│       └── index.js          # NL-to-ZCQL logic, guardrails, query execution

├── react-app/

│   └── src/

│       ├── App.js            # Chat UI

│       └── App.css

├── catalyst.json

└── .catalystrc



\## Setup \& Local Development



\### Prerequisites

\- Node.js 18+

\- \[Zoho Catalyst CLI](https://www.npmjs.com/package/zcatalyst-cli): `npm install -g zcatalyst-cli`

\- A Zoho Catalyst account and project (create one at \[console.catalyst.zoho.in](https://console.catalyst.zoho.in))

\- A free Gemini API key from \[aistudio.google.com/apikey](https://aistudio.google.com/apikey)



\### 1. Clone the repo

```bash

git clone https://github.com/varunboga/ksp-crime-assistant.git

cd ksp-crime-assistant

```



\### 2. Link to your own Catalyst project

```bash

catalyst login

catalyst init

```

Select an existing Catalyst project (create one first in the console if needed).



\### 3. Add your Gemini API key

Create `functions/ksp\_crime\_assistant\_function/catalyst-config.json` (this file is gitignored and not included in the repo):

```json

{

&#x20;   "deployment": {

&#x20;       "name": "ksp\_crime\_assistant\_function",

&#x20;       "stack": "node24",

&#x20;       "type": "basicio",

&#x20;       "env\_variables": {

&#x20;           "GEMINI\_API\_KEY": "YOUR\_GEMINI\_API\_KEY\_HERE"

&#x20;       }

&#x20;   },

&#x20;   "execution": {

&#x20;       "main": "index.js"

&#x20;   }

}

```



\### 4. Create the Data Store table

In the Catalyst console → Cloud Scale → Data Store, create a table named `fir\_records` with these columns:



| Column | Type |

|---|---|

| fir\_id | Text |

| fir\_date | DateTime |

| police\_station | Text |

| area | Text |

| crime\_type | Text |

| section\_of\_law | Text |

| status | Text |

| description | Text |



Add a few sample rows to test with.



\### 5. Install dependencies and deploy

```bash

cd functions/ksp\_crime\_assistant\_function \&\& npm install \&\& cd ../..

cd react-app \&\& npm install \&\& cd ..

catalyst deploy

```



The deploy output will give you your live function URL and web app URL.



\## Guardrails / Safety Design



\- The LLM is only ever asked to produce `SELECT` statements — the prompt explicitly forbids INSERT/UPDATE/DELETE/DROP

\- A secondary code-level validator re-checks every generated query before execution, rejecting anything that isn't a SELECT or contains forbidden keywords

\- Ambiguous or out-of-scope questions receive a clarification request instead of a fabricated answer

\- The exact query used is always returned alongside the answer for full auditability



\## Future Development



\- Voice input/output for hands-free field use

\- Predictive crime hotspot mapping

\- Cross-district data federation

\- Automated report generation

\- Kannada-language support



\## Team



\*\*DuoDynamos\*\*

\- Boga Varun (Team Lead)

