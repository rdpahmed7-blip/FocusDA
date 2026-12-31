                From Hindsight to Foresight.



WORKSPACE AND ADMIN SPECIFICATION
         Page Content, Layout, Containers and Animations
              for Signed-in Users and Administrators
                     Version 1.0 | December 2026
   Companion to the Design Document and Public Website Specification

                                                                   Workspace and Admin Specification | Version 1.0



Table of Contents
1. How to Use This Document . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

2. Page Map and Access . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

3. App Shell . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

4. Containers and Motion . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 4

5. Workspace Home . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 5

6. Step 1: Upload and Clean . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 5

7. Step 2: Dashboard . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 6

8. Step 3: Predict Setup and Training . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 7

9. Step 4: Results . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 7

10. Step 5: Predictions . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 8

11. History (Premium) . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 9

12. Plan and Upgrade . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 9

13. Profile and Log Out . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 10

14. In-app Manual and User States . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 10

15. Admin: Payment Requests . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 11

16. Admin: Users . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 11

17. Admin: Usage and Revenue . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 12

18. Rules for All Signed-in Pages . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 12




                                                    Page 2

                                                                          Workspace and Admin Specification | Version 1.0



1. How to Use This Document
This document covers every page after sign in. Colours, fonts, components and accessibility rules come
from the FocusDA Design Document. Each section names a container code (W1 to W8) and a motion
code (A1 to A6). Content is final screen copy; [square brackets] mark instructions. Names and numbers
shown in copy are examples.


2. Page Map and Access
 Area      Page                                                     Address                    Access

 User      Workspace home                                           /workspace                 Verified user

 User      Steps 1 to 5: Upload, Dashboard, Predict setup,          /workspace/...             Verified user
           Results, Predictions

 User      History and report detail                                /history                   Premium; lapsed users
                                                                                               can read saved items

 User      Plan and upgrade                                         /plan                      Verified user

 User      Profile                                                  /profile                   Verified user

 User      User manual                                              /manual                    Anyone

 Admin     Payment requests                                         /admin/payments            Admin only

 Admin     Users and user detail                                    /admin/users               Admin only

 Admin     Usage and revenue                                        /admin/analytics           Admin only



3. App Shell

                                        Top bar: logo, menu, plan badge, profile


                                              Step bar (workspace only)


                                                Retention clock banner


                                           Page content, maximum 1200 px


                                            Layout: User shell, desktop.

 Section             Content (use as written)                                            Container and effect

 Top bar             Workspace | History | Plan | Manual. Plan badge: Free or            W1, 56 px navy. Active item
                     Premium. Profile menu: Profile, Log out.                            has gold underline.




                                                        Page 3

                                                                           Workspace and Admin Specification | Version 1.0


 Section                 Content (use as written)                                          Container and effect

 Step bar                1 Upload & clean, 2 Dashboard, 3 Predict setup, 4 Results, 5      W2, 56 px. A2. Connector
                         Predictions. Locked step: Finish the previous step first.         lines stop at the circles and
                                                                                           never cross labels. Mobile:
                                                                                           Step 2 of 5.

 Retention clock         Your model and data will be deleted in 2 h 41 min.                Navy banner, cannot be
                                                                                           dismissed; turns gold in the
                                                                                           last 30 minutes.

 Admin shell             Left sidebar: Payments (pending count), Users, Analytics.         240 px navy sidebar; drawer
                         Top: Admin, profile menu.                                         on tablet.



4. Containers and Motion
 Code       Container                Design

 W1         Top bar                  Navy, fixed.

 W2         Step bar                 White with bottom Line border.

 W3         Panel card               White, 1 px Line border, 12 px radius, 24 px padding.

 W4         Side panel               240 px, Light background; drawer on small screens.

 W5         Canvas                   Large white chart area with title and actions.

 W6         Metric tile              Large number, label and one-line explanation.

 W7         Data table               Sticky navy header, striped rows, pagination of 25.

 W8         Dialog or drawer         Centred dialog or right drawer with dimmed background.


 Code       Effect                        Specification

 A1         Content fade-in               Fade up 12 px, 250 ms.

 A2         Step progress                 Line fills and tick draws, 400 ms.

 A3         Loading skeleton              Gentle shimmer until data arrives.

 A4         Chart transition              Values morph to new chart, 500 ms.

 A5         Count-up                      Metric counts to value, 700 ms, once.

 A6         Drawer, dialog, toast         Slide or fade, 200 ms; toast hides after 4 s (errors stay).

With reduced motion enabled, every effect shows its final state immediately. Workspace motion is
deliberately quieter than on public pages.




                                                           Page 4

                                                                          Workspace and Admin Specification | Version 1.0



5. Workspace Home
Address: /workspace
Purpose: Start or resume an analysis.

                              Welcome                                                      Usage meter


            Active analysis                         Active analysis                             Active analysis


                                              Layout: Workspace home.

 Section              Content (use as written)                                           Container and effect

 Welcome              Welcome, Ayesha. What would you like to find out today?            W3. A1.

 Usage                Free: 0 of 1 analysis used in the last 24 hours. Premium: 1 of     W6 with progress bar.
                      3 used.

 Start                [Button] New analysis                                              Primary button.

 Active analyses      File name, step reached, time left. [Continue]                     W3 cards; Premium may
                                                                                         show up to 3.

 Empty state          Upload a CSV or Excel file to begin. [Link] Read the               W3, dashed border.
                      manual

 Limit reached        You have used your analysis for today. The next one is             Gold banner; New analysis
                      available in 18 h 20 min. [See Premium]                            disabled.



6. Step 1: Upload and Clean
Address: /workspace/upload
Purpose: Load a file and show every automatic change.

                        Upload box                                                 Detected attributes


                                                  Cleaning report tiles


                                                                                                   Continue


                                                    Layout: Step 1.

 Section              Content (use as written)                                           Container and effect

 Upload box           Drop your CSV or Excel file here. Maximum 10 MB and                W3 dashed; border turns teal
                      50,000 rows. [Browse files]                                        and box lifts while dragging.

 Progress             Uploading… Cleaning your data…                                     Progress bar.




                                                        Page 5

                                                                              Workspace and Admin Specification | Version 1.0


 Section                   Content (use as written)                                               Container and effect

 Attributes                Column name and type: Number, Category, Date; free text                W7. A3 then A1.
                           shows Not used.

 Cleaning report           Duplicate rows removed, missing numbers filled, missing                Five W6 tiles. A5.
                           categories filled, outliers flagged, dates left empty.

 Errors                    This file has 61,200 rows. The limit is 50,000. [Other                 Red banner with fix and
                           messages: Design Document 8.1]                                         Choose another file.

 Next                      [Button] Continue to dashboard                                         A2.



7. Step 2: Dashboard
Address: /workspace/dashboard
Purpose: Explore what happened.

           Attributes                                               View tabs and chart actions


          Attribute list                                                    Chart canvas


                                                                                                          Continue


                                                          Layout: Step 2.

 Section                   Content (use as written)                                               Container and effect

 Attribute panel           Attributes [search]. Click or drag to X or Y. Dates: group by          W4. Dragged chip lifts.
                           Day, Month, Year.

 Canvas                    Revenue by month. Badge: Recommended: Line chart.                      W5. A4.

 Actions                   Change chart | Export image | Export PDF | New view                    Menu shows suitable charts
                                                                                                  only.

 Views                     View 1, View 2                                                         Tabs; underline slides.

 Empty                     Pick one or two attributes to see a chart.                             Centred hint.

 Next                      [Button] Continue to prediction                                        A2.




                                                              Page 6

                                                                            Workspace and Admin Specification | Version 1.0



8. Step 3: Predict Setup and Training
Address: /workspace/predict
Purpose: Choose what to predict.

                              Label and inputs                                             Task and ranges


                                                                                                  Train model


                                                          Layout: Step 3.

 Section             Content (use as written)                                              Container and effect

 Label               What do you want to predict? Label (output)                           W3 dropdown; dates not
                                                                                           listed.

 Inputs              Which attributes should the model use? Select all. Dates are          Checklist.
                     used in the dashboard only.

 Task badge          Regression (number) or Classification (category).                     Badge cross-fades on change.

 Ranges              Value ranges (optional). From, To, + Add range. Ranges                Regression only; rows slide
                     must not overlap.                                                     in.

 Train               [Button] Train model. Training your model. This usually               Full panel overlay with
                     takes under a minute.                                                 progress bar; no false
                                                                                           percentage.

 Failure             We could not train a model. Check your selections and try             Red banner; choices are kept.
                     again.



9. Step 4: Results
Address: /workspace/results
Purpose: Show how reliable the model is.

                                                          Quality warning


            Headline metric                                Second metric                          Third metric


                              Chart or confusion matrix                                          What it means


                                        Layout: Step 4; only the detected task is shown.

 Section             Content (use as written)                                              Container and effect

 Headline            R-squared 0.82: how much of the change in revenue the                 W6. A5.
                     model explains. Or Accuracy 88%.

 Regression          RMSE Rs. 4,210. Actual vs predicted chart.                            W5. Chart draws once.


                                                              Page 7

                                                                                 Workspace and Admin Specification | Version 1.0


 Section                Content (use as written)                                                Container and effect

 Classification         Precision, Recall, confusion matrix (rows actual, columns               W6 and W3 grid; hover
                        predicted).                                                             highlights cell.

 Warning                Your dataset is small (84 rows). Results may be unreliable.             Gold banner.

 Next                   [Button] Make predictions                                               A2.



10. Step 5: Predictions
Address: /workspace/predictions
Purpose: Use the model before it expires.

                                                      Single | Batch | What-if


           Scenario A                     Scenario B                                       Comparison result


                                                   Layout: Step 5, What-if tab.

 Section                Content (use as written)                                                Container and effect

 Tabs                   Single | Batch | What-if                                                Underline slides.

 Single                 One field per input. [Predict] Result: Predicted revenue Rs.            Form W3, result W6. A5.
                        482,000, with range if set.

 Batch                  Upload a file with the same input columns. Your file is not             Upload box, then W7.
                        stored.

 What-if                Scenario A, Scenario B, + Add scenario. [Compare] B is Rs.              Side by side cards; bars use
                        35,500 higher (+7.4%).                                                  A4. Stacked on mobile.

 Next                   [Button] Go to workspace, beside the page title once a prediction       Fades in.
                        has been made.

 Missing                Your file is missing: discount.                                         Red banner.
 columns

 Expired                Your model has expired. [Start a new analysis]                          Form is replaced by W3
                                                                                                notice.




                                                              Page 8

                                                                          Workspace and Admin Specification | Version 1.0



11. History (Premium)
Address: /history
Purpose: Read saved text reports.

                                                     Search and filters


                               Report list                                                 Report drawer


                                                     Layout: History.

 Section               Content (use as written)                                           Container and effect

 List                  Date, label, task type, headline metric. Search and filter by      W7. Row highlight.
                       date.

 Detail                Saved report. Charts, data and models are not stored.              W8 right drawer. A6.

 Empty                 Your saved reports will appear here.                               Centred W3.

 Free user             Saved history is a Premium feature. [Upgrade]                      Gold-bordered W3.



12. Plan and Upgrade
Address: /plan
Purpose: Compare plans and submit payment.

                Free plan                              Premium plan                                   Usage


                   Payment steps and account                                           Payment form


                                                      Request status


                                                      Layout: Plan.

 Section               Content (use as written)                                           Container and effect

 Current plan          Free or Premium, usage, next available time.                       W6.

 Plans                 Free: 1 analysis per 24 hours, deleted after 3 hours.              Two W3 cards; Premium
                       Premium: Rs. 2,999 per month, 3 per 24 hours, model kept           gold border.
                       24 hours, saved reports.

 Payment steps         1 Pay Rs. 2,999 to the account shown. 2 Enter amount,              W3; all text wraps fully.
                       transaction ID and name. 3 We review within 24 hours.

 Account details       Bank, account title, account number [entered by the team           Light box with Copy button.
                       before launch].




                                                          Page 9

                                                                     Workspace and Admin Specification | Version 1.0


 Section            Content (use as written)                                        Container and effect

 Form               Amount paid (Rs.), Transaction ID, Name. [Submit for            Confirmation toast. A6.
                    review]

 Status             Pending review / Approved / Not matched: check the              Status chip with icon and
                    transaction ID and submit again.                                text.



13. Profile and Log Out
Address: /profile
Purpose: Manage account details.

                                Profile form                                              Password card


                                                 Layout: Profile.

 Section            Content (use as written)                                        Container and effect

 Details            Full name, Phone number, Organization, Job role (editable).     W3 form. Toast: Profile
                    Email (read only). [Save changes]                               updated.

 Password           [Send password reset link]                                      Secondary button.

 Unsaved            You have unsaved changes. Leave page?                           W8 dialog.

 Log out            Log out from the profile menu; then show Log in. Analysis       No confirmation.
                    data stays until it expires.



14. In-app Manual and User States
Address: /manual and system states
Purpose: Help users recover without leaving work.

 Section            Content (use as written)                                        Container and effect

 Manual             Same content as the public manual; each step opens its own      W8 drawer from the step bar.
                    section.

 Suspended          Your account is suspended. Please contact the FocusDA           Full-page W3; app menu
                    team.                                                           hidden.

 Expired analysis   Your analysis has expired and its data was deleted. Upload      W3 with New analysis.
                    your file again to start a new one.

 Server waking      Waking up the server. The first request can take up to a        Mint banner with spinner.
                    minute.

 Session ended      Please log in again to continue.                                Redirect to Log in.




                                                       Page 10

                                                                       Workspace and Admin Specification | Version 1.0



15. Admin: Payment Requests
Address: /admin/payments
Purpose: Verify payments within 24 hours.

        Sidebar                                                Summary tiles


        Sidebar                                      Tabs, search and payment table


                                             Layout: Admin payments.

 Section          Content (use as written)                                            Container and effect

 Summary          Pending, Approved today, Rejected today.                            Three W6 tiles.

 Table            Tabs: Pending, Approved, Rejected. User, amount,                    W7; oldest pending first;
                  transaction ID, name, submitted, waiting time, action.              over 20 hours shown gold.

 Flags            Duplicate ID. Amount mismatch.                                      Gold chips with icon.

 Approve          Approve this payment? Confirm the money was received.               W8. Toast: Account
                  [Cancel] [Approve]                                                  upgraded and email sent.
                                                                                      Row fades out.

 Reject           Reason (required). [Cancel] [Reject]                                W8, red confirm button.

 Empty            Nothing to review right now.                                        Centred W3.



16. Admin: Users
Address: /admin/users
Purpose: Find and manage accounts.

        Sidebar                                             Search and filters


        Sidebar                                User table                                         User drawer


                                              Layout: Admin users.

 Section          Content (use as written)                                            Container and effect

 List             Search by email. Filters: Free, Premium, Suspended. Name,           W7.
                  email, organization, plan, status, joined.

 Detail           Profile, usage count, payment history. Uploaded data is             W8 right drawer.
                  never shown.

 Suspend          Suspend this user? They cannot use FocusDA until                    Red confirm dialog.
                  reactivated. [Cancel] [Suspend]

 Reactivate       Reactivate this account?                                            Dialog.


                                                     Page 11

                                                                     Workspace and Admin Specification | Version 1.0


 Section          Content (use as written)                                          Container and effect

 Downgrade        Move this user to the Free plan?                                  Dialog; toast on success.



17. Admin: Usage and Revenue
Address: /admin/analytics
Purpose: Track how the product is doing.

     Sidebar                                                   Date range


     Sidebar           Users               Active              Premium            Analyses              Revenue


     Sidebar                     Analyses per day                                  Revenue by month


                                           Layout: Admin analytics.

 Section          Content (use as written)                                          Container and effect

 Range            Last 7 days, 30 days, 12 months.                                  Segmented control.

 Tiles            Total users, Active users, Premium users, Analyses,               W6. A5.
                  Revenue (Rs.).

 Charts           Analyses per day; Revenue by month; Free and Premium              W5. A4.
                  split.

 Empty or error   No activity in this period. / Could not load figures. [Try        A3 while loading.
                  again]



18. Rules for All Signed-in Pages
 Area                   Rule

 Security               The server checks role and ownership on every request; non-admins see Page not found
                        for admin addresses.

 Responsive             Side panels become drawers; tables scroll inside their container; touch targets at least
                        44 px.

 Feedback               Every action shows loading, success or error. Buttons are disabled while sending to
                        prevent duplicates.

 Safety                 Suspend, downgrade, approve and reject always ask for confirmation.

 Accessibility          Keyboard access, visible focus, dialogs close with Esc, charts have a text summary.




                                                     Page 12

