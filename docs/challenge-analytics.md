# Knowledge Challenge reporting

In GA4 Admin → Data display → Custom definitions, create event-scoped dimensions for the following parameters before relying on historical breakdowns.

| Parameter | Values |
| --- | --- |
| participant_status | visitor, unverified, member |
| signup_source | challenge_result, challenge_library |
| attempt_type | standard, practice |
| challenge_date | Published date of the challenge |

In Explore → Free form, filter Event name to challenge_submitted and Attempt type to standard. Use Participant status as rows and Total users and Event count as values. The visitor row estimates distinct signed-out participants. It includes signed-out account holders. Consent, blocking and device changes affect counts. Users may appear in several rows. Use challenge_started for people who answered the first question.

For registrations, filter sign_up by Signup source. This counts successful account creation in those forms. Verification is separate. For conversion, use a funnel from visitor challenge_submitted to sign_up with challenge_result as the source within a defined window. Account for changes of browser.

For LinkedIn, compare challenge_linkedin_clicked, challenge_post_copied and challenge_card_download with observed sessions in Traffic acquisition filtered by linkedin / social and session campaign daily_challenge. These interactions do not establish that a post was published. Links can be forwarded and an existing session may retain its original attribution. Use challenge_link_copied and challenge_share_copied for generic copying, and challenge_shared for a completed native share request.

Verify the dimensions in Realtime or DebugView after release. Standard reporting may take 24–48 hours. Earlier events lack these parameters.

LinkedIn uses a public /c/ link per score, date and practice status. Anyone with the link can see those details. The preview carries no account identifier or answers. The link page skips the GA4 bootstrap and sends browsers to the dated challenge with campaign parameters. Changing the session secret invalidates existing signed preview links. Native share requests that include a PNG use challenge_image_shared. The receiving application decides which attachments and text it accepts.
