            From Hindsight to Foresight.



POP-UPS, LOADING AND ERROR STATES
             Dialogs, Toasts, Banners, Loaders,
               Error Pages and Empty States
                  Version 1.0 | December 2026
    Companion to the FocusDA Design and Page Specifications
                                                                    Pop-ups, Loading and Error States | Version 1.0



Table of Contents
1. How to Use This Document . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

2. Choosing the Right Pattern . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

3. Dialog Boxes . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

4. Toasts and Banners . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 4

5. Loading Screens and Progress . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 5

6. Error Pages . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 6

7. Inline Errors . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 7

8. Empty States . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 8

9. Behaviour and Accessibility Rules . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 8




                                                    Page 2
                                                                            Pop-ups, Loading and Error States | Version 1.0



1. How to Use This Document
This document lists every message, pop-up and interruption in FocusDA. Colours and components follow
the Design Document. Text is final screen copy; values such as times, sizes and email addresses are
examples. Tooltips, onboarding tours and in-app notification centres stay out of scope for version 1.0.


2. Choosing the Right Pattern
 Pattern              Use it when                                Rules

 Dialog               The user must decide before                Dimmed background; one at a time; Esc and Cancel
                      continuing.                                close it; focus returns to the trigger.

 Toast                An action succeeded.                       Bottom right (bottom on mobile); hides after 4 s;
                                                                 pauses on hover.

 Banner               A condition continues.                     Under the top bar; stays until resolved or dismissed.

 Inline message       One field or panel has a problem.          Beside the problem, with icon and text.

 Full page            The screen cannot be used.                 Illustration, plain explanation and one main action.

Stacking priority: error page, then dialog, banner and toast. Up to three toasts stack; errors never appear
only as a toast.


3. Dialog Boxes


                               Suspend this user?                                       X

                               They cannot use FocusDA until reactivated.




                                                       Cancel                Suspend




  Dialog anatomy: title, one sentence, close button, safe action and main action. 440 px wide; bottom sheet on mobile.




                                                        Page 3
                                                                       Pop-ups, Loading and Error States | Version 1.0


User dialogs
 Name and trigger           Exact text                                             Buttons and behaviour

 Leave with unsaved         Leave without saving? Your changes will be             Stay | Leave
 profile                    lost.

 New analysis while one     Start another analysis? This uses 1 of your 3          Cancel | Start
 is active (Premium)        daily analyses. Your current one stays available.

 Change setup after         Train a new model? The current results will be         Keep results | Train again
 training                   replaced.

 Cancel upload              Cancel this upload?                                    Continue upload | Cancel upload

 Free limit reached         Daily limit reached. You have used your                Close | See Premium
                            analysis for today. The next one is available in
                            18 h 20 min.

 Premium feature            Saved history is a Premium feature.                    Not now | Upgrade

 Session about to end       Still there? You will be logged out in 2 min.          Log out | Stay logged in

 Export                     Export chart. Choose Image or PDF.                     Cancel | Download


Admin dialogs
 Name and trigger           Exact text                                             Buttons and behaviour

 Approve payment            Approve this payment? Confirm the money                Cancel | Approve
                            was received.

 Approve a flagged          This request is flagged. Duplicate ID or amount        Cancel | Approve anyway
 payment                    mismatch. Have you checked it?                         (checkbox required)

 Reject payment             Reject request. Reason (required).                     Cancel | Reject

 Suspend                    Suspend this user? They cannot use FocusDA             Cancel | Suspend (red)
                            until reactivated.

 Reactivate                 Reactivate this account?                               Cancel | Reactivate

 Downgrade                  Move this user to the Free plan?                       Cancel | Downgrade



4. Toasts and Banners

 Your model and data will be deleted in 30 min.


                                                                Profile updated.

                             A warning banner (top) and a success toast (bottom right).




                                                      Page 4
                                                                      Pop-ups, Loading and Error States | Version 1.0


Event                Exact text                                                        Type

File uploaded        File cleaned successfully.                                        Toast

Model ready          Your model is ready.                                              Toast

Export done          Chart downloaded.                                                 Toast

Profile saved        Profile updated.                                                  Toast

Payment sent         Request received. We review payments within 24 hours.             Toast

Email resent         Verification email sent.                                          Toast

Admin approval       Account upgraded and email sent.                                  Toast

Retention            Your model and data will be deleted in 2 h 41 min.                Navy banner; gold in last 30
                                                                                       minutes

Small dataset        Your dataset is small (84 rows). Results may be                   Gold banner
                     unreliable.

Unbalanced classes   One class has far fewer rows than the others. Accuracy            Gold banner
                     may look better than it is.

Offline              You are offline. Check your connection.                           Red banner; disappears on
                                                                                       reconnect

Back online          You are back online.                                              Toast

Server waking        Waking up the server. The first request can take up to a          Mint banner with spinner
                     minute.



5. Loading Screens and Progress


                                                                            Training your model



                                                                         This usually takes under a minute.




                               Skeleton loader (left) and training loader (right).

Where                Text                                                            Behaviour

App start            Logo with its gold dot pulsing. “Loading FocusDA…”              Only if loading takes over 0.5 s

Page or table        No text; grey skeleton in the final layout.                     Gentle shimmer

Button               Label stays with a spinner.                                     Button disabled




                                                     Page 5
                                                                     Pop-ups, Loading and Error States | Version 1.0


Where                Text                                                        Behaviour

Upload               Uploading… 45%                                              Real percentage; Cancel
                                                                                 available

Cleaning             Cleaning your data…                                         Moving bar

Training             Training your model. This usually takes under a             Moving bar; no false
                     minute.                                                     percentage; Cancel

Predicting           Calculating predictions…                                    Spinner in result area

Exporting            Preparing your chart…                                       Spinner on Export

Taking too long      This is taking longer than usual.                           Keep waiting | Try again
(over 60 s)



6. Error Pages


                                                         !
                                     No internet connection
                              Check your network. We will reconnect automatically.


                                                   Try again




                              Network error page; all error pages use this layout.

Page                   Text                                                          Buttons and behaviour

Network error (no      No internet connection. Check your network. We will           Try again; retries when back
connection)            reconnect automatically.                                      online

Server unreachable     We cannot reach FocusDA. Please try again in a                Try again
                       moment.

500, server fault      Something went wrong on our side. Your choices on             Try again | Go to workspace
                       this screen are kept.

404, not found         This page is out of focus. We could not find it.              Go home. Also shown to
                                                                                     non-admins on admin pages

Maintenance            We are improving FocusDA. Please check back soon.             Refresh

Suspended              Your account is suspended. Please contact the                 Contact | Log out
                       FocusDA team.




                                                    Page 6
                                                                 Pop-ups, Loading and Error States | Version 1.0


Page                 Text                                                      Buttons and behaviour

Session expired      Please log in again to continue.                          Log in; return to the same
                                                                               page

Analysis expired     Your analysis has expired and its data was deleted.       Start a new analysis
                     Upload your file again to start a new one.

Browser not          Please update your browser to use FocusDA.                No action button
supported



7. Inline Errors
Case                 Exact text                                                     Action

Wrong file type      This file type is not supported. Export your sheet as CSV or   Choose another file
                     Excel (.csv, .xlsx).

File too large       This file is 14 MB. The limit is 10 MB.                        Choose another file

Too many rows        This file has 61,200 rows. The limit is 50,000.                Choose another file

Too few rows         Only 32 usable rows were found. At least 50 are needed.        Choose another file

No usable label      We could not find a column that is filled in for enough rows   Choose another file
                     to predict.

No usable columns    We found no number or category columns.                        Choose another file

Upload interrupted   Upload stopped. Your connection was lost.                      Retry upload

Training failed      We could not train a model. Check your selections and try      Try again; choices kept
                     again.

Batch columns        Your file is missing: discount.                                Choose another file

Export failed        We could not create the file.                                  Try again

Login                Email or password is incorrect.                                Stay on form

Unverified           Verify your email to continue.                                 Resend link

Too many attempts    Too many attempts. Please wait a minute and try again.         Button paused

Ranges               Ranges must not overlap.                                       Highlight fields

Required field       This field is required.                                        Under field

Payment ID reused    This transaction ID has already been submitted.                Under field




                                                 Page 7
                                                                 Pop-ups, Loading and Error States | Version 1.0



8. Empty States
Screen              Text                                                            Action

New user            Upload a CSV or Excel file to begin.                            New analysis

History             Your saved reports will appear here.                            New analysis

Dashboard           Pick one or two attributes to see a chart.                      Attribute panel

Payments (admin)    Nothing to review right now.                                    None

User search         No users match your search.                                     Clear search

Analytics           No activity in this period.                                     Change dates



9. Behaviour and Accessibility Rules
Rule                   Requirement

Never lose work        Keep form entries and selections after an error.

Limits are fair        A failed upload or rejected file does not use up a daily analysis.

No double actions      Disable the button while a request is running.

Plain language         Say what happened and what to do next; never show codes or technical traces.

Screen readers         Announce toasts politely and errors at once; dialogs trap focus.

Reduced motion         Replace shimmer, pulse and slides with static states.




                                                  Page 8
