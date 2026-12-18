# Grader review · 18 December 2026

The [original rules](terra-plan.md) and raw answers remain fixed. The following checks are exploratory. They were chosen after reviewing the first SQLite and Node runs, before running the Python and BLS extensions.

## Does the exact citation establish the requested fact?

A full SQLite page title establishes a date. A heading that explicitly names **this specific patch release**, the exact version and the correct date does too. In the first SQLite round, two paragraphs cited through Tavily MCP contained the patch headings in both the native text and the corresponding upstream record. The preset rules rejected them. The second check accepts this wording. A list of changes in a *prior* version remains ineligible.

A Node.js page title that identifies both the requested version and its parenthesized status establishes that status. The first Firecrawl API run cited those titles. The original checker also required the date and, for the later release, the codename in the same fragment. The second check accepts the exact version and status for that field alone. The separate codename field still needs the dated, named release heading.

Apply both changes to both channels for every round. Keep all other checks intact, including the actual selected passage, source, deadline, decision and domain restriction. Never replace the selected citation with another one the agent could have used.

## Was information lost in delivery?

For a given MCP call, hold the exact upstream bytes fixed. Compare the source fields in the response, what a direct client would have been shown and what the actual server path delivered to the same host. Require a match to the correct page and a reviewed heading or clause. Count each required field once per assignment by its deadline. Treat a mismatch as a prompt to inspect the server output and host parser separately. Interpret these checks conditional on the requests made through MCP. They do not identify how a direct agent would have searched or answered.

## Interpretation rule

If the sign of a comparison depends on accepting an equivalent heading, report that dependence prominently. A correct value alone can never establish a supported result. A failure of the preset checker alone can never establish that the server withheld evidence.

## Additional BLS checks frozen before the reversed runs

After the first extension, we checked three additional representations against the sources. These checks join the two heading changes under the alternate rule. They do not change the preset scores.

- [December Summary table A](https://www.bls.gov/news.release/archives/empsit_01092026.htm) supplies a rate even when the cited record lacks the prose sentence. Require the caption, ordered month headers and full unemployment-rate row in the same selected passage and in a single original field. The compact archive retains those three exact lines, omitting intervening rows. The October dash cannot establish noncollection.
- The same release names the unemployment rate and month in its opening paragraph. Accept the complete rate-and-month clause on that page.
- The [embedded August release](https://www.bls.gov/news.release/archives/empsit_09052025.htm?embed=true) and the [standard release](https://www.bls.gov/news.release/archives/empsit_09052025.htm) both identify August and report the same rate. Recognize that exact alternate URL in evidence checks only. Keep the underlying read policy intact.

The original checker passed 13 of 16 API and 13 of 16 MCP assignments in round one. Applying only the SQLite and Node heading changes yielded 14 each. Applying the BLS checks as well yielded 16 each. This is calibration on known answers. Freeze the entire alternate rule for round two. No further variants will be added for this pilot. Reversed runs use fresh sessions with the same pages and questions. They check repeatability, not generalization to unseen questions.
