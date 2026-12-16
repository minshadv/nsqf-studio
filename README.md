# NSQF Studio — Kerala ITI Documents Explorer & AI Studio

Free web app for Kerala ITI instructors (ITD Kerala): an AI generator for **Lesson Plan (NSF1), Demonstration Plan (NSF2), Information Sheet (NSF3) and Job Sheet (NSF4)**, plus MCQ banks, mind maps, classroom PPT, VEO 3 storyboards, NotebookLM export, and a **live trainee test with login, score card and leaderboard**.

- **No server and no subscription.** It runs as a static website on GitHub Pages.
- **Each instructor uses their own free Gemini key**, which is stored only in their own browser.
- **Trainee data goes to each instructor's own Google Sheet** through a free Apps Script.

| File | Purpose |
|---|---|
| `index.html` | Instructor studio (all modules) |
| `test.html` | Trainee test page (register / login → test → score card) |
| `Code.gs` | Google Apps Script backend (paste into your Sheet) |

---

## 1. Website-ലേക്ക് ഇടാൻ (GitHub Pages — ഒരിക്കൽ മാത്രം, website ഉടമ ചെയ്യേണ്ടത്)

1. github.com-ൽ account ഉണ്ടാക്കുക / login ചെയ്യുക.
2. **New repository** → പേര് ഉദാ: `nsqf-studio` → **Public** → Create.
3. **Add file → Upload files** → `index.html`, `test.html`, `Code.gs`, `README.md` ഈ നാല് ഫയലുകളും upload ചെയ്യുക → **Commit changes**.
4. Repository **Settings → Pages** → Source: **Deploy from a branch** → Branch: **main** / **(root)** → Save.
5. 1–2 മിനിറ്റ് കഴിഞ്ഞ് ലിങ്ക് കിട്ടും: `https://<your-username>.github.io/nsqf-studio/`
   ഈ ഒരു ലിങ്ക് എല്ലാ instructor-മാർക്കും ഷെയർ ചെയ്യാം.

> Netlify / Cloudflare Pages-ലും ഇതേ നാല് ഫയലുകൾ drag-and-drop ചെയ്താൽ മതി.

## 2. ഓരോ Instructor-ഉം ചെയ്യേണ്ടത്

### a) Gemini AI (2 മിനിറ്റ്, free)
1. https://aistudio.google.com/apikey → **Create API key**.
2. Website തുറന്ന് മുകളിലെ **Connect AI** → key paste ചെയ്യുക → **Test API Key** → **Load my available models** → **Save**.
3. ഇതേ സ്ക്രീനിൽ Profile (ITI പേര്, Instructor പേര്, Trade) പൂരിപ്പിക്കുക.

### b) Trainee Test-ന് Google Sheet (5 മിനിറ്റ്, free)
1. Google Drive → പുതിയ **Google Sheet**.
2. **Extensions → Apps Script** → ഉള്ള കോഡ് മായ്ച്ച് `Code.gs` മുഴുവൻ paste ചെയ്യുക (Settings-ലെ **Copy Code.gs** ബട്ടൺ വഴി കോപ്പി ചെയ്യാം).
3. മുകളിൽ `const ADMIN_KEY = 'CHANGE-ME';` എന്നത് നിങ്ങളുടെ സ്വന്തം രഹസ്യ കോഡ് ആക്കുക (കുറഞ്ഞത് 6 അക്ഷരം) → Save (💾).
4. മുകളിൽ function ആയി **setup** തിരഞ്ഞെടുത്ത് **Run** → **Review permissions** → നിങ്ങളുടെ account → *Advanced → Go to project (unsafe)* → **Allow**.
   (ഇത് നിങ്ങൾ തന്നെ എഴുതിയ script ആയതുകൊണ്ടാണ് Google ഈ മുന്നറിയിപ്പ് കാണിക്കുന്നത്.)
5. **Deploy → New deployment** → ⚙️ **Web app** → *Execute as*: **Me**, *Who has access*: **Anyone** → **Deploy** → **Web app URL** (`…/exec`) കോപ്പി ചെയ്യുക.
6. Studio → Settings → **Apps Script Web App URL**-ഉം **Admin Key**-ഉം നൽകി → **Test connection** → **Save**.

`Code.gs` പിന്നീട് മാറ്റിയാൽ: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. അപ്പോൾ URL മാറില്ല.

## 3. കുട്ടികൾക്ക് ടെസ്റ്റ് നടത്തുന്ന വിധം
1. **MCQs Generator** → Generate (അല്ലെങ്കിൽ NIMI format `.txt` import) → ചോദ്യങ്ങൾ എഡിറ്റ് ചെയ്യുക.
2. **Run in Trainee Test Portal** → സമയം, മാർക്ക്, shuffle, retake എന്നിവ സെറ്റ് ചെയ്യുക → **Publish**.
3. കിട്ടുന്ന **link / QR** WhatsApp ഗ്രൂപ്പിൽ ഇടുക അല്ലെങ്കിൽ projector-ൽ QR കാണിക്കുക.
4. കുട്ടികൾ ആദ്യ തവണ **Register** ചെയ്യും (Name, Roll No, Mobile, 4-digit PIN, photo optional). പിന്നീടുള്ള എല്ലാ ടെസ്റ്റിനും അതേ Roll No + PIN ഉപയോഗിച്ച് **Login** ചെയ്യാം.
5. ഫലങ്ങൾ Google Sheet-ലെ **Results** ടാബിലും Studio → **Trainee Test → Live Leaderboard**-ലും കാണാം. Excel ആയും ഡൗൺലോഡ് ചെയ്യാം.
6. PIN മറന്നാൽ: **Registered Trainees → Reset PIN**. ഒരു കുട്ടിക്ക് വീണ്ടും എഴുതാൻ അനുവദിക്കാൻ: leaderboard-ലെ ↺ ബട്ടൺ.

## CBT MCQ module (version 3)
- **Paper types:** lesson/topic test, **Full CBT model paper – 75 Q** (Trade Theory 38 · Workshop Calculation & Science 6 · Engineering Drawing 6 · Employability Skills 25, 2 marks each), or one section only.
- **Language:** *English + Malayalam* (every question and option translated) or *English only*. **Add Malayalam** translates imported/old questions.
- **Picture questions:** crop diagrams from the NIMI book into the tray → AI makes "part marked as 'X'", "identify the symbol/component" questions. Tap the picture in the editor to place / move the **X arrow**. Options can also be pictures (symbols, gates).
- **Import NIMI CBT PDF:** imports NIMI / DGT sample papers (like *Wireman 2nd Year Set 1–3*). It reads the answer key, drops the Hindi text, cuts out the question and option pictures, and keeps the sections. You can then translate the questions to Malayalam.
- **Printed paper** in CBT layout (Sr. No. / Question Body and Alternatives / Marks, A1–A4, answer-key table).
- The trainee test page shows pictures, a **മലയാളം** on/off button and section-wise marks.

> **Updating from an earlier version:** paste the new `Code.gs` into Apps Script → Save → **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. The URL stays the same; old exams keep working.

## What changed compared with the earlier Gemini version
- **Real trainee login.** Self-registration with a hashed PIN and a signed session token. Answers are **graded on the server**, so the correct answers never reach the student's phone before they submit. One attempt per test unless you allow retakes. If the page reloads, the trainee's progress is kept on their phone. A submission that fails because of a weak network is retried automatically.
- **The test link works on any phone.** It carries the exam ID and your own Apps Script address, so one public website can serve every instructor's separate Google Sheet.
- **A free backend is used everywhere.** Google Sheet + Apps Script replaces Firebase. The admin key is enforced, the default `1234` PIN is gone, and spreadsheet formula injection is blocked.
- **No guessed model names.** "Load my available models" lists the Gemini models that your own key can actually use. If a model is retired, the app falls back to a working one automatically.
- **Safer AI output.** AI-written HTML is cleaned before it is shown, which stops script injection. JSON-mode output is parsed robustly.
- **Better documents.** The official NSF1–NSF4 layouts are fully editable. "Insert figure" placeholders show where diagrams belong. You can resize, move or replace images. Next Lesson / Next Skill is filled in automatically. Profile, date and name changes can be re-applied with one tap.
- **Diagrams.** Auto-detection of diagrams on PDF pages, a manual cropper that works with touch, and multi-image upload with drag-and-drop or tap-to-insert at the cursor.
- **Work is not lost.** Drafts are saved automatically. The library is kept in IndexedDB, which allows large documents with images, and you can back it up or restore it. Split-up and settings can be exported or imported to share with colleagues.
- **Works on a phone.** Fit-to-width zoom for A4 sheets and touch-friendly controls throughout.

## Privacy
- API keys, your profile and saved documents never leave your browser, except for the calls to Google's Gemini API.
- Trainee names, mobiles, PINs (stored hashed) and results stay in **your** Google Sheet. The website owner receives nothing.
- Mobile numbers are masked on score cards.
- Do not save your API key on shared or public computers.
