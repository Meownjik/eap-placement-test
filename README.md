# EAP placement test

Static English for Academic Purposes placement for a pre-C1 course. Each of the three forms has 25 items, a 30-minute timer, and a mix of multiple choice and text input. The same items appear on each attempt of a form. Questions and multiple-choice options are shuffled per attempt. Short reading passages appear with their linked questions.

## Student links

| Form | Add to the site URL |
| --- | --- |
| A | `?testId=eap-a` |
| B | `?testId=eap-b` |
| C | `?testId=eap-c` |

Opening the site without an ID shows the three forms. Additional published IDs work via their direct link. When browser storage is available, reloading resumes an attempt with the original deadline and order. Time expiry submits the answers already entered. The app stores attempts locally and has no central results collection.

## Placement

| Score | Estimated level | Placement |
| --- | --- | --- |
| 22–25 | C1 | Ready |
| 18–21 | Strong B2 | Ready |
| 14–17 | Shaky B2 | Ready |
| 0–13 | Below B2 | Additional training recommended |

These cut scores are provisional. The forms use the same blueprint, with seven grammar and structure items, six academic vocabulary items, six items on academic use of evidence, and six reading and interpretation items. The forms have not been piloted or equated. The estimate covers the skills sampled by the test and is intended for course placement. It does not assess speaking, listening, or extended writing.

## Edit and publish a test

1. Open `editor.html` on the site, or download and open it as a local file. Use **Open source JSON** to import the corresponding `<id>.source.json`, or create a new test.
2. Edit the 25 questions, reading passages, time limit, cut scores, and review settings. With both review settings off, the result shows only score and level. With **Show missed questions** on, the result lists incorrect and unanswered items. **Show correct answers** adds answers and explanations to that list, or shows the full key when enabled on its own.
3. Download **source JSON** and keep it privately for future edits. Use **Download app package** and place the resulting file at `data/tests/<id>.eap.json`.
4. Commit the app package and publish the updated branch. Share the link `?testId=<id>`. For a new form, the direct link works without adding it to the homepage.

Text answers ignore capitalisation by default and use the accepted variants supplied in the editor. Surrounding whitespace, repeated internal spaces, and common typographic apostrophes and hyphens are normalised. Enable **Require exact capitalisation** on an individual question when case matters.

The app packages use XOR and Base64 to obscure text and keys from casual viewing. A client can recover the contents. Keep candidate and key PDFs and editable source JSON outside the public repo. The ignore rules cover these file types, and the workflow stages only the web app and app packages.

## Host on GitHub Pages

Put the contents of this folder at the root of a new public repository using a branch named `main`. In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source. The included workflow deploys on pushes to `main`. If the initial push ran before you enabled Pages, open **Actions → Deploy EAP placement to Pages → Run workflow**.

Use the website URL shown in **Settings → Pages**. To preview locally, run `python -m http.server 8000` from this folder and open `http://localhost:8000/`. The editor can also be opened directly from disk.
