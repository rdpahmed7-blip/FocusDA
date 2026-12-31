         From Hindsight to Foresight.



PUBLIC WEBSITE SPECIFICATION
   Page Content, Layout, Containers and Animations
          From the Landing Page to Sign In
             Version 1.0 | December 2026
       Companion to the FocusDA Design Document
                                                                          Public Website Specification | Version 1.0



Table of Contents
1. How to Use This Document . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

2. Site Map, Header and Footer . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

3. Container System . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 4

4. Motion and Effects Library . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 5

5. Home Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 5

6. About Product Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 7

7. Features Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 8

8. How It Works Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 9

9. Pricing Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 10

10. Founding Team Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 11

11. User Manual Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 12

12. FAQ Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 12

13. Contact Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 13

14. Privacy Policy Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 14

15. Terms of Use Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 14

16. Sign Up Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 15

17. Email Verification Pages . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 15

18. Log In Page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 16

19. Password Recovery Pages . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 16

20. System Pages and States . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 17

21. Global Quality Standards . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 17




                                                    Page 2
                                                                      Public Website Specification | Version 1.0



1. How to Use This Document
This document tells the designer and developers what every public page says, how it is arranged and how
it moves. Colours, fonts, logo rules, buttons, inputs, breakpoints and accessibility rules are not repeated
here: follow the FocusDA Design Document. Each section below names a container code (C1 to C10)
and a motion code (M1 to M8), defined in Sections 3 and 4. Text in the content column is final website
copy; text in [square brackets] is an instruction, not copy.

To read as a credible international product, the site uses plain global English, one consistent grid,
generous white space and honest claims. It shows no invented customer numbers, testimonials or partner
logos.


2. Site Map, Header and Footer
 Page                            Address                             Reached from

 Home                            /                                   Logo, Home tab

 About Product                   /about-product                      Header

 Features                        /features                           Header

 How It Works                    /how-it-works                       Header, Home

 Pricing                         /pricing                            Header

 Founding Team                   /team                               Header, footer

 User Manual                     /manual                             Header, footer

 FAQ                             /faq                                Footer, Pricing

 Contact                         /contact                            Footer

 Privacy Policy                  /privacy                            Footer, Sign up

 Terms of Use                    /terms                              Footer, Sign up

 Sign up                         /signup                             Header, call-to-action buttons

 Check your email / Verified     /verify-email                       Sign up, email link

 Log in                          /login                              Header

 Forgot / Reset password         /forgot-password, /reset-password   Log in, email link

 Suspended, Not found            /suspended, /404                    System




                                                    Page 3
                                                                               Public Website Specification | Version 1.0


 Section               Content (use as written)                                         Container and effect

 Header (all           Logo. About Product, Features, How It Works, Pricing,            Sticky, 72 px, max width
 pages)                Team, Manual. Right side: Log in (text) and Get started          1200 px. M5. Current page
                       free (button).                                                   has a gold underline. A 3 px
                                                                                        teal line separates it from
                                                                                        the page. Under
                                                                                        1024 px: menu button opens
                                                                                        a right-side drawer.

 Footer (all           From Hindsight to Foresight.                                     C9, four columns; accordion
 pages)                Product: About, Features, How It Works, Pricing. Help:           on mobile. No animation.
                       User Manual, FAQ, Contact. Company: Founding Team.
                       Legal: Privacy, Terms.
                       © 2026 FocusDA. All rights reserved.



3. Container System
Every section uses one of these containers. Sections are 96 px apart vertically on desktop and 56 px on
mobile.

 Code      Container              Design                                                      Hover or state effect

 C1        Hero                   Full width, soft Light-to-white gradient, two columns       None
                                  (6 + 6). Home: Navy with a teal glow, title of 40 to 72 px.

 C2        Content band           White, 1200 px maximum; reading text 720 px                 None
                                  maximum.

 C3        Tinted band            Light background, used to separate every second             None
                                  section.

 C4        Feature card           White, 1 px Line border, 12 px radius, icon above title.    M3

 C5        Bento grid             Cards of mixed width on 12 columns, for highlights.         M3

 C6        Split panel            Text one side, product visual the other; sides alternate.   None

 C7        Call-to-action         Navy, centred headline, gold button.                        M7 on button
           band

 C8        Form card              White, 440 px wide (640 px for Sign up), centred or         Focus states from
                                  beside a navy brand panel.                                  Design Document

 C9        Footer                 Navy background, white and mint text.                       Link underline

 C10       Accordion              Full-width rows with plus or minus icon.                    M6




                                                         Page 4
                                                                        Public Website Specification | Version 1.0



4. Motion and Effects Library
Motion supports understanding and never delays the user. Animate only position, scale and opacity to
keep pages smooth. When the device asks for reduced motion, show the final state with no movement.

 Code    Effect             Trigger               Specification

 M1      Hero entrance      Page load             Headline, text, buttons fade up 16 px one after another, 80
                                                  ms apart, 500 ms, ease-out.

 M2      Scroll reveal      Section enters view   Fade up 24 px, 450 ms, once only. Cards stagger by 70 ms.

 M3      Card lift          Hover or keyboard     Rise 4 px, soft shadow, teal border, 200 ms.
                            focus

 M4      Chart draw         Chart enters view     Bars grow from zero or line draws left to right, 900 ms,
                                                  once.

 M5      Header condense    Scroll past 40 px     Height 72 to 60 px, white blurred background and shadow,
                                                  200 ms.

 M6      Accordion          Click or Enter        Height expands, icon rotates, 250 ms.

 M7      Button response    Hover, press          Darker shade; arrow shifts 4 px; press scales to 0.98, 120
                                                  ms.

 M8      Page change        Navigation            New page fades in, 200 ms; view starts at top.



5. Home Page
Address: /
Purpose: Explain the product in seconds and lead the visitor to Sign up.




                                                  Page 5
                                                                                  Public Website Specification | Version 1.0



                                                           Header


                        Hero text + buttons                                        Animated dashboard


             Fact                             Fact                         Fact                                   Fact


                         What is FocusDA                                                Product screen


                    Step 1                                 Step 2                                        Step 3


                Benefit                                    Benefit                                       Benefit


                Benefit                                    Benefit                                       Benefit


                Use case                                  Use case                                   Use case


                               Free                                                       Premium


                                                     Call-to-action band


                                                           Footer


                             Layout: Home, desktop. On mobile every row stacks into one column.

Section                  Content (use as written)                                           Container and effect

Hero                     From Hindsight to Foresight.                                       C1 on Navy, gold button. M1 on
                                                                                            text; visual is the forecast
                                                                                            chart of the log-in page, a
                         Your spreadsheet already knows. Just ask it.                       sample dashboard with M4,
                         Upload your data, see what happened and predict what’s             labelled “Example data”.
                         next, without writing code.
                         [Buttons] Get started free | See how it works
                         Note: Free plan available. CSV and Excel supported.

Fact strip               No code needed | Up to 50,000 rows | Your uploaded file is         Navy, four ticked items in one row, 2
                         never stored | Free to start                                       x 2 on mobile. M2.

What is                  A virtual data analyst in your browser. FocusDA turns a            C6 with the logo and six moving features on
FocusDA                  labeled spreadsheet into a descriptive dashboard and a             the right. M2.
                         trained prediction model. It cleans the data and chooses the
                         model; you choose the questions.

Three steps              Three steps to an answer.                                          C2, three columns, each with its
                         1 Upload your spreadsheet. 2 Explore what happened. 3              number and a picture of the
                         Predict what’s next.                                               screen. M2, M4.

Why use it               Why teams choose clarity over guesswork                            C3 with C5, six cards. M2 then M3.
                         No code, no queue: get answers yourself.
                         Clean data, clearly: every change is reported.
                         You stay in control: pick what to compare and predict.
                         Trust, with proof: quality metrics for every model.
                         Test before you act: compare what-if scenarios.
                         Your file stays yours: uploads are not stored.



                                                           Page 6
                                                                                          Public Website Specification | Version 1.0


 Section                 Content (use as written)                                                 Container and effect

 Use cases               Built for everyday decisions.                                            C2, three cards that show the
                                                                                                  question in large type. M2, M3.
                         Sales: what drives revenue?
                         Customers: who is likely to return?
                         Operations: which orders may be delayed?
                         Note: results depend on your data.

 Plans preview           Start free. Grow when ready.                                             C3, two cards; Premium has
                         Free: 1 analysis per 24 hours.                                           a gold border. M2.
                         Premium: Rs. 2,999 per month, 3 analyses per 24 hours,
                         saved text reports.
                         [Link] Compare plans

 Closing call            Less guessing. More knowing.                                             C7. M2.
                         Start with the spreadsheet you already have.
                         [Button] Get started free



6. About Product Page
Address: /about-product
Purpose: Tell the story behind the product.

                                                               Header


                                                            Centred hero


                       Illustration                                                         Problem


                                      Answer                                                          Illustration


                                                           Vision statement


           Principle                           Principle                      Principle                              Principle


                                                            Call-to-action


                                          Layout: About Product, alternating split panels.

 Section                 Content (use as written)                                                 Container and effect

 Hero                    Your data analyst, in the browser.                                       C1, centred. M1.
                         Focused analysis of what happened and what is likely to
                         happen.



                                                               Page 7
                                                                                Public Website Specification | Version 1.0


 Section            Content (use as written)                                            Container and effect

 Problem            The problem. Business users hold valuable data but lack             C6, illustration left. M2.
                    coding and statistics skills, so questions wait for an analyst
                    and spreadsheets stay under-used.

 Answer             Our answer. One guided path from upload to charts and               C6, mirrored. M2.
                    predictions, explained in plain language.

 Vision             Upload a spreadsheet. Pick what matters. Get answers.               C3, large centred quotation.
                                                                                        M2.

 Principles         Simple: one clear action at a time.                                 Four C4 cards. M2, M3.
                    Transparent: every automatic change is shown.
                    Responsible: predictions are estimates, not guarantees.
                    Private: original files are not stored.

 Call               See it with your own data. [Button] Get started free                C7.



7. Features Page
Address: /features
Purpose: Show everything the product does.

                                                       Header


                                                        Hero


                                                     Sticky tabs


                    Text                                                           Visual


                              Visual                                                          Text


                    Text                                                           Visual


           Metric                       Metric                         Metric                          Metric


                                        Layout: Features, one block per tab.

 Section            Content (use as written)                                            Container and effect

 Hero               Everything between your spreadsheet and your decision.              C1, short. M1.

 Tabs               Prepare | Explore | Predict | Evaluate                              Sticky tab bar below header;
                                                                                        underline slides between
                                                                                        tabs.




                                                       Page 8
                                                                           Public Website Specification | Version 1.0


 Section         Content (use as written)                                            Container and effect

 Prepare         CSV and Excel up to 10 MB and 50,000 rows (at least 50              C6 with cleaning-report
                 usable rows). Automatic column detection, removal of                visual. M2.
                 duplicates, filling of missing values and outlier checks, with
                 a cleaning report.

 Explore         Pick attributes and get a recommended chart. Change chart           C6 mirrored. M4.
                 type, view trends by day, month or year, and export as image
                 or PDF.

 Predict         Automatic choice of regression or classification. Single,           C6. M2.
                 batch and what-if predictions. Date columns are used on the
                 dashboard only.

 Evaluate        Accuracy, precision, recall and confusion matrix for                C3 with metric cards. M3.
                 classification; R-squared and RMSE for regression.

 Call            [Button] Try it free                                                C7.



8. How It Works Page
Address: /how-it-works
Purpose: Remove doubt before signup.

                                                    Header


                                                     Hero


               Step visual                                                Vertical timeline


                                                   Data tips


                   Free data life                                              Premium data life


                                                 Call-to-action


                   Layout: How It Works, timeline with a sticky visual that changes per step.

 Section         Content (use as written)                                            Container and effect

 Hero            From file to forecast in guided steps.                              C1. M1.
                 No training needed.




                                                    Page 9
                                                                              Public Website Specification | Version 1.0


 Section           Content (use as written)                                             Container and effect

 Timeline          1 Create an account and verify your email.                           C2, vertical timeline; the teal
                   2 Upload a CSV or Excel file.                                        line fills as the user scrolls;
                   3 Review the cleaning report.                                        each step uses M2.
                   4 Build your dashboard.
                   5 Choose what to predict and which inputs to use.
                   6 Check the model’s quality.
                   7 Predict and export charts.

 Data tips         Prepare your file: one header row; one record per row;               C3, checklist card.
                   include the column you want to predict; avoid free-text
                   columns.

 Data life         Free: processed data and model are deleted after 3 hours.            Two C4 cards with clock
                   Premium: kept for 24 hours; text reports are saved.                  icons.

 Call              Ready? [Button] Create your account                                  C7.



9. Pricing Page
Address: /pricing
Purpose: Make limits and price fully clear.

                                                        Header


                                                         Hero


                      Free plan                                                    Premium plan


                                                   Comparison table


              1                            2                              3                              4


                                                    FAQ accordion


                                  Layout: Pricing, two centred cards above the table.

 Section           Content (use as written)                                             Container and effect

 Hero              Simple pricing. No surprises.                                        C1, short, centred. M1.

 Plan cards        Free, Rs. 0: 1 analysis per 24 hours; data and model deleted         Two C4 cards; Premium
                   after 3 hours; no saved results. [Get started free]                  raised with gold border and
                   Premium, Rs. 2,999 per month: up to 3 analyses per 24                “For regular use” badge. M2,
                   hours; model kept 24 hours; saved text reports and history.          M3.
                   [Start free, then upgrade]




                                                       Page 10
                                                                               Public Website Specification | Version 1.0


 Section              Content (use as written)                                         Container and effect

 Comparison           Analyses per 24 hours: 1 / 3. Data kept: 3 h / 24 h. History:    C2 table with sticky header;
                      No / Yes. File limit: 10 MB, 50,000 rows for both.               mobile shows stacked cards.

 How to upgrade       1 Sign in and open Plan. 2 Pay by bank transfer or digital       C3, four numbered cards.
                      wallet. 3 Submit amount, transaction ID and name. 4 We           M2.
                      review within 24 hours and email you on approval.

 Short FAQ            Does Premium renew automatically? No, each month is paid         C10. M6.
                      manually.
                      What happens when it ends? You return to Free; saved
                      reports stay readable.



10. Founding Team Page
Address: /team
Purpose: Show the people responsible for the product.

                                                        Header


                                                         Hero


              Basit                                      Bilal                                  Abdullah


                           Farid                                                       Zohaib


                                                     Call-to-action


                                          Layout: Team, second row centred.

 Section              Content (use as written)                                         Container and effect

 Hero                 The people behind FocusDA.                                       C1, centred. M1.
                      Five BS Data Science students with one goal: answers
                      without code.

 Team cards           Basit Ali, UI/UX Designer & QA Lead: designs screens and         C4 in rows of 3 and 2, in this
                      leads quality checks.                                            order. Photo or initials in a
                      Ahmad Bilal, Lead Developer: leads development and               circle; photo zooms 1.05 on
                      hosting.                                                         hover. M2, M3.
                      M. Abdullah Mirza, ML Engineer: builds and tests the
                      machine learning code.
                      Ghulam Farid, Product Manager: shapes product,
                      requirements and design.
                      M. Zohaib, Requirements & Deployment Engineer:
                      requirements, deployment and testing.

 Call                 Have a question for us? [Button] Contact the team                C7.



                                                        Page 11
                                                                               Public Website Specification | Version 1.0



11. User Manual Page
Address: /manual
Purpose: Help a first-time user complete every step alone.

                                                         Header


                                                         Search


     Sticky section menu                                      Article                                    On this page


                           Previous                                                     Next


                   Layout: Manual, documentation style; side menu becomes a dropdown on mobile.

 Section              Content (use as written)                                          Container and effect

 Header area          User Manual. From upload to answer, step by step. [Search         C2; search filters headings
                      box] Search the manual                                            instantly.

 Getting started      Sign up, open the verification email, click the link, then log    Article block with
                      in.                                                               screenshot.

 Upload and           Drag in your file or choose Browse. Read the cleaning report      Same style.
 clean                before you continue.

 Dashboard            Select attributes. Keep the recommended chart or choose           Same style.
                      Change chart. Use Export to save it.

 Predict setup        Choose the label (what to predict) and inputs. A text label, or   Same style plus tip box.
                      a number with 10 or fewer distinct values, is classification;
                      otherwise regression. Value ranges are optional.

 Results              Accuracy is the share of correct predictions. R-squared is the    Definition cards.
                      share of variation explained. RMSE is the typical size of
                      error.

 Predictions and      Use Single, Batch or What-if before your model expires. See       Same style. Previous and
 plans                Pricing for limits.                                               Next buttons.



12. FAQ Page
Address: /faq
Purpose: Answer common doubts.




                                                        Page 12
                                                                                    Public Website Specification | Version 1.0



                                                           Header


                                                            Hero


        Category menu                                                    Accordion list


                                             Layout: FAQ, categories on the left.

 Section                Content (use as written)                                            Container and effect

 Hero                   Questions, answered.                                                C1, short.

 Product                Do I need to code? No.                                              C10. M6.
                        Which files work? CSV and Excel, up to 10 MB and 50,000
                        rows.
                        Can it forecast by date? No. Dates are used for dashboard
                        trends only.
                        Can I choose the algorithm? No, FocusDA selects it.

 Data and               Is my file stored? No. Processed data is held temporarily and       C10. M6.
 accounts               deleted after 3 hours (Free) or 24 hours (Premium).
                        Are predictions guaranteed? No, they are estimates.
                        Is my phone number verified? No.

 Payments               How long does approval take? Within 24 hours.                       C10. M6.
                        Which methods work? Bank transfer or a digital wallet.



13. Contact Page
Address: /contact
Purpose: Give visitors one clear way to reach the team.

                                                           Header


                                                            Hero


                              Contact card                                                     Help links


                                                      Layout: Contact.

 Section                Content (use as written)                                            Container and effect

 Hero                   Talk to us. Questions about your account, a payment or the          C1, short.
                        product.

 Contact card           Email the FocusDA team. [Button] Send email                         C8. Button opens the mail
                        Include your account email. For payments, include the               app with the team’s support
                        transaction ID. Never send your password.                           address, set before launch.
                                                                                            M7.



                                                           Page 13
                                                                               Public Website Specification | Version 1.0


 Section           Content (use as written)                                            Container and effect

 Help links        Read the User Manual | Browse the FAQ                               Two C4 cards. M3.



14. Privacy Policy Page
Address: /privacy
Purpose: State what data is collected and how long it is kept.

 Section           Content (use as written)                                            Container and effect

 Title             Privacy Policy. Last updated: [launch date].                        C2, reading width; sticky
                                                                                       contents list on desktop.

 What we collect   Name, email, password (stored only as a hash), phone                Numbered heading.
                   number, organization, job role, payment details you submit,
                   and usage counts.

 Your files        Uploaded files are not stored. Processed data and models are        Highlighted note box.
                   deleted after 3 hours (Free) or 24 hours (Premium). Premium
                   text outputs are saved.

 Use and sharing   We use data to run your account, provide analyses, verify           Numbered heading.
                   payments and send essential emails. We do not sell personal
                   data. Hosting and database providers (Render, Supabase)
                   process it for us.

 Your choices      Edit your profile after signing in. Contact us to request           Numbered heading.
                   account deletion.



15. Terms of Use Page
Address: /terms
Purpose: Set fair rules for using the service.

 Section           Content (use as written)                                            Container and effect

 Title             Terms of Use. Last updated: [launch date].                          C2, same template as
                                                                                       Privacy.

 Account           Give accurate details and keep your password private. One           Numbered headings
                   account per email.                                                  throughout.

 Acceptable use    Upload only data you have the right to use. Do not attempt to
                   break, overload or misuse the service.

 Predictions       Results are estimates. You are responsible for decisions
                   made with them.

 Plans             Limits are shown on Pricing. Premium is Rs. 2,999 per
                   month, activated after payment is verified.



                                                     Page 14
                                                                              Public Website Specification | Version 1.0


 Section             Content (use as written)                                          Container and effect

 Suspension          Accounts that break these terms may be suspended. The
                     service may change or be unavailable at times.



16. Sign Up Page
Address: /signup
Purpose: Create an account with little effort.

                                                 Small header: logo


                Navy brand panel                                            Sign-up form card


                                           Layout: Sign up, split screen.

 Section             Content (use as written)                                          Container and effect

 Brand panel         From Hindsight to Foresight. No code. No analyst queue.           Navy half; slow chart line
                     Just your spreadsheet.                                            with M4. Hidden on mobile.

 Form                Create your account. Full name, Email, Phone number,              C8. Fields validate on
                     Organization, Job role, Password (at least 8 characters,          leaving; button shows
                     show/hide).                                                       spinner.
                     [Button] Create account
                     By creating an account you agree to the Terms and Privacy
                     Policy.
                     Already have an account? Log in

 Errors              Enter your full name.                                             Under the field, fade in 150
                     Enter a valid email address.                                      ms; no shaking.
                     Use at least 8 characters.



17. Email Verification Pages
Address: /verify-email
Purpose: Confirm the email address before use.

 Section             Content (use as written)                                          Container and effect

 Check your          Check your inbox. If [email] is new here, we sent it a              C8 centred; envelope icon
 email               verification link. [Resend link] [Use a different email]           draws once. Resend shows a
                     Already have an account? [Log in]                                 60-second countdown.

 Verified            Email verified. Your account is ready. [Log in]                   Check mark draws, 600 ms.

 Link expired        This link has expired. [Send a new link]                          C8 with warning icon.




                                                     Page 15
                                                                               Public Website Specification | Version 1.0



18. Log In Page
Address: /login
Purpose: Return users to their workspace quickly. This is the last public step.

                                                  Small header: logo


                                                     Log-in card


                                        Layout: Log in, single centred card.

 Section           Content (use as written)                                            Container and effect

 Form              Welcome back. Email, Password (show/hide).                          C8 centred on tinted
                   [Button] Log in                                                     background. M1.
                   Forgot password?
                   New to FocusDA? Create a free account

 Messages          Email or password is incorrect.                                     Banner inside the card;
                   Verify your email to continue. [Resend link]                        spinner for waits over 1
                   Waking up the server. This can take up to a minute.                 second.

 After sign in     [Verified users go to the Workspace. Admins go to Payment           M8.
                   requests. Suspended users see the notice page.]



19. Password Recovery Pages
Address: /forgot-password, /reset-password
Purpose: Let users regain access safely.

 Section           Content (use as written)                                            Container and effect

 Forgot password   Reset your password. Email. [Send reset link] Back to log           C8.
                   in

 Sent              If an account exists for this email, a reset link is on its way.    Same card, content
                                                                                       cross-fades.

 New password      Choose a new password. New password, Confirm                        C8.
                   password. [Save password]
                   Error: Passwords do not match.

 Success or        Password updated. [Log in] / This link has expired. [Request        Check or warning icon.
 expired           a new link]




                                                      Page 16
                                                                              Public Website Specification | Version 1.0



20. System Pages and States
Address: /404, /suspended
Purpose: Keep visitors oriented when something goes wrong.

 Section              Content (use as written)                                         Container and effect

 Not found            This page is out of focus. We could not find it. [Go home]       C2 centred; logo dot pulses
                                                                                       once.

 Suspended            Your account is suspended. Please contact the FocusDA            C8.
                      team. [Contact]

 Loading              Loading FocusDA…                                                 Skeleton blocks with gentle
                                                                                       shimmer.

 Offline or error     Something went wrong. Check your connection and try              Red banner from Design
                      again. [Try again]                                               Document.



21. Global Quality Standards
 Area                          Standard

 Responsive                    Follow Design Document breakpoints; no sideways scrolling; touch targets at least
                               44 px.

 Speed                         Main content visible within 2.5 seconds on a typical mobile connection; compress
                               images; load below-fold visuals later. Public pages are static, so they do not wait for
                               the backend.

 Search and sharing            Each page has a unique title, such as “Pricing | FocusDA”, a one-line description,
                               and a logo share image.

 Accessibility                 Aim for WCAG 2.2 level AA; keyboard access; skip-to-content link; text
                               alternatives; reduced-motion support.

 International readiness       Plain English, no idioms in instructions, unambiguous dates (29 Dec 2026),
                               currency shown as Rs. with room for other currencies later.

 Build order                   Header and footer, containers, Home, Sign up and Log in, then the remaining pages.




                                                       Page 17
