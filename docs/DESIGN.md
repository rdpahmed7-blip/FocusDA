                             From Hindsight to Foresight.




                      DESIGN DOCUMENT
                          FocusDA: Web-Based Virtual Data Analyst
                    UI/UX Design Specification | Version 1.0 | December 2026
                        Based on Product Requirements Document v1.0
                               Machine Learning Course Project
                           BS Data Science, Fall 2026, Section DE2


Team Member                             Role

Basit Ali                               UI/UX Designer & QA Lead (design owner)

Ahmad Bilal                             Lead Developer

M. Abdullah Mirza                       ML Engineer

Ghulam Farid                            Product Manager (design co-owner)

M. Zohaib                               Requirements & Deployment Engineer
                                                                                                                            Design Document | Version 1.0



Table of Contents

1. Introduction and Design Goals . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

2. Design Principles . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   3

3. Brand Identity . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 4

4. Design System . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   5

5. Information Architecture . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .        6

6. Screen Specifications . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .     8

     6.1 Landing home page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .         8

     6.1.1 About Product page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 10

     6.1.2 Founding Team page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 11

     6.1.3 User Manual page . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 12

7. Responsive Design . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 21

8. Content, Messages and States . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 22

9. Accessibility and Usability . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 23

10. Requirements Traceability . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 23

11. Handoff and Open Design Items . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 23




                                                                            Page 2
                                                                                                            Design Document | Version 1.0



1. Introduction and Design Goals
This document defines how FocusDA looks, feels and behaves. It turns the requirements in the Product
Requirements Document (PRD) v1.0 into screens, components and content rules that the developers can build and
the QA lead can test. It covers every screen a free user, a premium user and an admin will see.
FocusDA is used by non-technical managers who are working with their own business data, often under time
pressure. The design therefore has one job: make a multi-step data workflow feel like filling in a short form.

Design goal            What it means                                                       How it is measured

Clarity                One main action per screen; plain words instead of statistical      Test users name the next step without help.
                       terms.

Guided flow            The five workspace steps always show where the user is and          4 of 5 test users go from upload to
                       what comes next.                                                    prediction unaided (PRD success criterion).

Trust                  Every automatic change is shown, and data retention is              Cleaning report and expiry banner appear
                       always visible.                                                     on every analysis.

Speed                  Fast first view; clear waiting states for slow free-tier servers.   Loading message appears within 1 second
                                                                                           of any request.

Reach                  Works on laptops and phones.                                        All screens pass the checks in Section 7.
Scope. Version 1.0 only: the exclusions in PRD Section 5.2 (dark mode, onboarding tour, tooltips, sample dataset,
in-app notifications and others) are not designed here.


2. Design Principles
Principle                 Rule                                                     Example in FocusDA

Show, then ask            Show the result of an automatic step before asking       The cleaning report is shown before the Continue
                          the user to continue.                                    button.

Speak the user’s          Use business words first and technical terms             “What do you want to predict?” with “Label
language                  second.                                                  (output)” as the field name.

Make limits visible       State limits before the user hits them.                  The upload box states 10 MB and 50,000 rows; the
                                                                                   plan page shows usage.

Fail helpfully            Every error says what happened and how to fix it.        “This file has 61,200 rows. The limit is 50,000.”

Never hide the clock      Retention is part of the product, so always display      “Your model and data will be deleted in 2 h 41
                          it.                                                      min.”

One accent for            Gold is reserved for premium and for attention.          Upgrade button, premium card and warning banners.
premium




                                                                 Page 3
                                                                                                    Design Document | Version 1.0



3. Brand Identity
The identity continues the PRD: a deep navy and teal base, mint highlights and a gold accent. The tagline is From
Hindsight to Foresight.

3.1 Logo




Rule                      Specification

Clear space               Keep free space equal to the height of the “F” icon on all sides.

Minimum size              Full logo: 90 px wide on screen. Icon only: 24 px.

Backgrounds               Full-colour logo on white or light surfaces. On navy, use the white-and-mint version (to be exported
                          by the designer).

Do not                    Stretch, recolour, add shadows or place on busy images.


3.2 Colour palette
Colour          Hex               Use

Navy            #182040           Headers, navigation, headings, primary text on light surfaces

Teal            #4A7F78           Primary buttons, links, active states, chart lead colour

Mint            #8AD7CA           Highlights, info badges, secondary chart colour

Gold            #E7B755           Premium, focus ring, warnings, key call to action

Light           #EFF4F3           Page sections, cards, table stripes

Ink             #1F2430           Body text

Line            #C9D8D5           Borders and dividers

Success         #2E7D5B           Confirmations

Error           #B3392F           Errors and rejections

White text on Teal has a contrast ratio of about 4.6:1 and navy text on gold about 8:1, both above the 4.5:1
minimum for normal text. Chart colour order: Teal, Navy, Gold, Mint, slate blue (#7A8AB5), clay (#C97B5A).




                                                           Page 4
                                                                                                         Design Document | Version 1.0



3.3 Typography
Style              Size / line height           Weight                  Use

Display            32 / 40 px                   Semi-bold               Landing page headline only

Heading 1          28 / 36 px                   Semi-bold               Page titles

Heading 2          22 / 30 px                   Semi-bold               Card and section titles

Heading 3          18 / 26 px                   Semi-bold               Panel titles, tab labels

Body               16 / 24 px                   Regular                 Default text, form fields

Small              14 / 20 px                   Regular                 Helper text, table cells

Caption            12 / 16 px                   Regular                 Chart notes only; never for required instructions
UI font: Inter (free, open source) with a system sans-serif fallback. The PRD and this document use a serif face
for print only. Numbers in tables and metrics use tabular figures so columns align.

3.4 Voice and formats
• Friendly, direct, short sentences. Address the user as “you”.
• Money is always in rupees: Rs. 2,999, with a comma every three digits and no decimals unless the data has
  them.
• Durations: “2 h 41 min”. Dates: “23 Dec 2026”.
• Explain metrics in one line when first shown, for example “R-squared: how much of the change in revenue the
  model explains.”


4. Design System
4.1 Layout and spacing
Item                         Specification

Spacing unit                 8 px base: 4, 8, 12, 16, 24, 32, 48.

Desktop grid                 12 columns, 24 px gutters, content max width 1200 px, centred.

Workspace layout             Top bar 56 px; step bar 56 px; content area below. Dashboard builder uses a 240 px attribute panel on
                             the left.

Corner radius                Buttons and inputs 8 px; cards 12 px; chips fully rounded.

Elevation                    Cards use a 1 px Line border; shadows only on menus and dialogs.




                                                               Page 5
                                                                                                        Design Document | Version 1.0



4.2 Components
Component            Specification                                                             States

Primary button       Teal fill, white bold text, 40 px high, minimum width 96 px. One per      Default, hover (darker teal), focus
                     screen section.                                                           (gold ring), disabled (grey), loading
                                                                                               (spinner, label kept)

Secondary button     White fill, teal border and text.                                         Same as primary

Premium button       Gold fill, navy text. Used only for upgrade actions.                      Same as primary

Text input /         40 px high, Line border, label above, helper text below.                  Default, focus (teal border), error
dropdown                                                                                       (red border and message), disabled

Step bar             Five numbered steps: Upload & clean, Dashboard, Predict setup,            Locked steps show “Finish the
                     Results, Predictions. Completed steps are teal and clickable; the         previous step first” on press.
                     current step is navy with a gold ring; later steps are grey and locked.

Cards                White surface, Line border, 16 to 24 px padding.                          Selected (teal border), disabled
                                                                                               (grey text)

Data table           Navy header row, striped rows, 40 px row height, horizontal scroll        Hover row, empty, loading
                     on small screens.                                                         skeleton

Chips and badges     Mint for info, gold for warnings and premium, grey for neutral.           —
                     Attribute type chips: Number (grey), Category (mint), Date (gold).

Banners              Full-width strip under the step bar. Gold = warning, red = error, mint    Dismissible except the retention
                     = info, navy = retention clock.                                           clock

Tabs                 Underlined tabs; active tab has a navy label with a teal underline.       Default, active, disabled

Dialogs and toasts   Dialog for confirmations (for example admin Reject). Toast for short      —
                     confirmations, auto-hide after 4 seconds.

Progress and         Spinner with a text message for any wait over 1 second; progress bar      —
loading              for training.


4.3 Iconography
Simple line icons, 20 px, 1.75 px stroke, in Navy or Teal. Icons always have a text label except for the close and
menu buttons, which carry accessible names.

4.4 Chart guidelines
• The recommended chart follows PRD FR-11: histogram, bar, scatter, grouped bar or box plot, stacked bar, or
  line chart for date with number. Only chart types that suit the data are offered in “Change chart” (FR-12).
• Every chart has a title, labelled axes with units (Rs., units, %), and a legend only when there is more than one
  series.
• Date axes can be grouped by day, month or year.
• When a category has more than 12 values, show the top 11 and group the rest as “Other”.
• Use gridlines in Line colour, no 3D effects, and start bar charts at zero.
• The Export button sits on every chart and offers image or PDF (FR-23).


5. Information Architecture
The product has three areas. Public pages need no account. User pages need a verified email. Admin pages need
the admin role.



                                                            Page 6
                                                                                                           Design Document | Version 1.0



                  Public                                     User (verified)                                       Admin


              Home (landing)                                   Workspace                                  Payment requests



              About Product                                 History (premium)                             User management



              Founding Team                                 Plan and upgrade                              Usage and revenue



               User Manual                                        Profile



          Sign up and verify email                             User manual



         Log in and reset password



                           Workspace steps: Upload and clean > Dashboard > Predict setup > Results > Predictions

                                                            Figure 1: Site map


Area              Navigation                                                                Access rule

Public            Top tabs: Home, About Product, Founding Team, User                        Anyone.
                  Manual, Pricing; plus Log in and Sign up.

User              Top bar: Workspace, History, Plan, Manual, and a profile                  Verified email required (FR-2).
                  menu (Profile, Log out).                                                  Suspended users see a notice and cannot
                                                                                            continue (FR-28).

History           Premium only. Free users see an upgrade prompt instead of a               Premium plan.
                  list.

Admin             Left sidebar: Payments, Users, Analytics.                                 Admin role only; other users receive a
                                                                                            “page not found” screen.




                                                                 Page 7
                                                                                                                         Design Document | Version 1.0



6. Screen Specifications
Each screen has a wireframe and a table of its elements. Wireframes show structure and content, not final visual
polish. Figures and names in the wireframes are examples.

6.1 Landing home page
                focusda.app


                             Home       About Product       Founding Team        User Manual       Pricing                         Log in      Sign up




    From Hindsight                                                                                Revenue by month (Rs.)


    to Foresight.
    Your spreadsheet already knows. Just ask it.
    See what happened and predict what’s next, without code.


          Get started free                  About product




    What is FocusDA?
    A web-based virtual data analyst for managers and business users. Upload a labeled CSV or Excel file and get a clear dashboard plus
    a trained prediction model. FocusDA handles the cleaning and model choice; you choose the questions.



    Why use FocusDA?

      No code, no queue                                 Clean data, clearly                                You stay in control
      Get answers yourself instead of waiting for       Automatic cleaning, with every change              Pick the attributes to compare and the
      an analyst.                                       shown in a report.                                 value to predict.




      Trust, with proof                                 Test before you act                                Your file stays yours
      Every model comes with standard quality           Compare what-if scenarios side by side.            Uploaded files are never stored.
      metrics.



    Three steps to an answer

      1 Upload                                          2 Explore                                          3 Predict
      Drop in your spreadsheet.                         See what happened.                                 See what’s next.



      Free                                                                       Premium Rs. 2,999 / month
      1 analysis per 24 hours                                                    3 analyses per 24 hours, saved reports
      Data deleted after 3 hours                                                 Model kept for 24 hours



        Less guessing. More knowing.                                                                                      Get started free
        Start with the spreadsheet you already have.


    About Product | Founding Team | User Manual | Pricing



                                                            Figure 2: Landing home page



                                                                        Page 8
                                                                                              Design Document | Version 1.0



Landing home page: elements
 Element               Behaviour                                                                             PRD

 Navigation tabs       Home, About Product, Founding Team, User Manual and Pricing. Each of the first        —
                       four opens its own page; Pricing scrolls to the plan strip on Home. The current tab
                       has a gold underline.

 Hero                  Tagline, catchy line, one-sentence promise, Get started free (to Sign up) and About   Sec. 3
                       product.

 What is FocusDA       Short introduction to the product.                                                    Sec. 1

 Why use FocusDA       Six benefit cards.                                                                    Sec. 2, 3

 Three steps           Upload, Explore, Predict.                                                             Sec. 6

 Plan strip            Free and Premium limits, price in rupees.                                             Sec. 9

 Closing band          Final catchy line with a Get started free button.                                     —

 Footer                Links to the public pages.                                                            —



Approved copy lines
 Place                              Line

 Hero                               Your spreadsheet already knows. Just ask it.

 Benefits                           No code, no queue.

 Explore and Predict                See what happened. See what’s next.

 Closing band                       Less guessing. More knowing.


Mobile: the tabs collapse into a menu, benefit cards and plan cards stack in one column, and the Get started
free button stays prominent in the hero.




                                                         Page 9
                                                                                                                  Design Document | Version 1.0



6.1.1 About Product page
                focusda.app/about-product


                              Home   About Product       Founding Team        User Manual      Pricing                      Log in     Sign up



   Your data analyst, in the browser.
   Focused analysis of what happened and what will likely happen.



      The problem                                                             Our answer
      Business users hold valuable data but lack coding and statistics        A guided path from a spreadsheet to charts and predictions, in
      skills, so every question waits for an analyst.                         plain language.




   What you can do

      Descriptive dashboard                    Compare attributes, follow trends by date and export charts.



      Prediction                               Regression and classification with automatic model choice.



      Predict your way                         Single, batch and what-if predictions.



      Honest quality                           Accuracy or R-squared and supporting metrics for every model.



   Good to know
   CSV and Excel files up to 10 MB and 50,000 rows. Dates are used on the dashboard only, not for prediction. Predictions are estimates
   and depend on the quality of your data.



           Get started free



                                                         Figure 3: About Product page


 Element                         Behaviour                                                                                  PRD

 Problem and answer              Two cards explaining why the product exists.                                               Sec. 2

 Capabilities                    Four rows covering dashboard, prediction and quality.                                      FR-10 to FR-22

 Good to know                    States limits honestly before signup.                                                      FR-5, FR-6




                                                                    Page 10
                                                                                                                  Design Document | Version 1.0



6.1.2 Founding Team page
               focusda.app/team


                            Home      About Product        Founding Team       User Manual       Pricing                    Log in     Sign up



  The people behind FocusDA
  Five BS Data Science students, one goal: answers without code.




                        BA                                                AB                                           AM

                     Basit Ali                                     Ahmad Bilal                                M. Abdullah Mirza
             UI/UX Designer & QA Lead                              Lead Developer                                  ML Engineer

        Designs the screens and leads quality            Leads development and web hosting.           Works on the machine learning code and
                       checks.                                                                                       testing.




                                                GF                                              MZ

                                          Ghulam Farid                                        M. Zohaib
                                          Product Manager                       Requirements & Deployment Engineer

                               Shapes the product, its requirements and         Handles requirements, deployment and
                                              design.                                          testing.




                                                          Figure 4: Founding Team page


Element                          Behaviour

Member cards                     Initials avatar, name, role and one line of responsibility. A photo can replace the initials.

Order                            Basit Ali, Ahmad Bilal, M. Abdullah Mirza, Ghulam Farid, M. Zohaib.

Mobile                           Cards stack in one column in the same order.




                                                                      Page 11
                                                                                                             Design Document | Version 1.0



6.1.3 User Manual page
                 focusda.app/manual


                           Home       About Product     Founding Team          User Manual       Pricing             Log in   Sign up



   Getting started                       User Manual
                                         From upload to answer, step by step.
   Upload and clean

                                           1. Create your account
   Dashboard
                                           Sign up with your email, then click the verification link.

   Predict setup

                                           2. Upload your file
   Results
                                           Choose a CSV or Excel file, then read the cleaning report.

   Predictions

                                           3. Build your dashboard
   Plans and limits
                                           Pick attributes. Keep the recommended chart or change it.



                                           4. Set up prediction
                                           Choose the value to predict and the inputs. Dates are not used.



                                           5. Read your results
                                           Check accuracy or R-squared before relying on predictions.



                                           6. Predict
                                           Use single, batch or what-if before your model expires.




                                                         Figure 5: User Manual page


 Element                     Behaviour                                                                                  PRD

 Section menu                Jumps to a section; collapses to a dropdown on mobile.                                     FR-24

 Access                      Public from the landing tab; the same page opens from the Manual link and                  FR-24
                             from each workspace step.




                                                                    Page 12
                                                                                                                            Design Document | Version 1.0



6.2 Sign up, verification and log in
               focusda.app/signup




                                                           Create your account
         F                                                 We will email a link to verify your address.
             Focus DA
                                                           Full name                                         Email

                                                            Ayesha Khan                                        ayesha@company.pk


                                                           Phone number                                      Password
     From Hindsight
                                                            +92 300 0000000                                    ••••••••••
     to Foresight.
                                                           Organization                                      Job role
     No code. No analyst queue.
                                                            Lahore Traders                                     Sales Manager
     Just your spreadsheet.



                                                                                                   Create account


                                                                                          Already have an account? Log in


                                                             Password: at least 8 characters.
                                                             The phone number is stored for contact only and is not verified.




                                                          Figure 3:
                                                                 6: Sign up screen


Element                         Behaviour                                                                                                PRD

Form fields                     Full name, email, phone number, organization, job role, password. All required.                          FR-4

Validation                      Errors appear under each field when it loses focus. Password needs at least 8 characters                 FR-1
                                (proposed). One account per email.

Create account                  Sends a verification email and opens the “Check your email” screen with a Resend                         FR-2
                                link.

Log in                          Email and password; “Forgot password?” link. Wrong details show “Email or                                FR-1, FR-2
                                password is incorrect.” Unverified accounts see a prompt to verify.

Password reset                  Email form, then a time-limited link to set a new password.                                              FR-3




                                                                   Page
                                                                    Page 13
                                                                         9
                                                                                                                             Design Document | Version 1.0



6.3 Workspace step 1: Upload and clean
                 focusda.app/workspace


   F   FocusDA                                                                                                    Workspace History             Plan   Manual


        1    Upload & clean              2   Dashboard               3   Predict setup          4     Results                    5     Predictions



                                                                                Detected attributes

                   Drop your CSV or Excel file here                             order_date                                        Date

                       Maximum 10 MB and 50,000 rows                            region                                               Category

                                                                                quantity                                          Number
                                 Browse files
                                                                                discount                                          Number

                                                                                revenue                                           Number




       Cleaning report
       Duplicate rows removed                             Missing numbers filled (median)                  Missing categories filled
       12                                                 34                                               5
       Outliers flagged (IQR rule)                        Dates left empty
       8                                                  3                                                                Continue to dashboard



       Your uploaded file is not stored. Your data will be deleted in 3 hours.



                                                         Figure 4:
                                                                7: Upload and cleaning report


Element                              Behaviour                                                                                                  PRD

Upload box                           Drag and drop or Browse. Accepts .csv and .xlsx only. Shows file name and size after                       FR-5
                                     selection.

Limit check                          Rejects files over 10 MB or 50,000 rows, or with fewer than 50 usable rows, with the                       FR-5, FR-9
                                     messages in Section 8.

Detected attributes                  Table of column names with type chips. Date columns are labelled Date; free-text                           FR-6, FR-7
                                     columns are listed as “Not used”.

Cleaning report                      Counts for each automatic change: duplicates, filled numbers, filled categories, flagged                   FR-8
                                     outliers, dates left empty.

Retention banner                     Visible from this step onward.                                                                             FR-26




                                                                             Page 14
                                                                             Page 10
                                                                                                                                 Design Document | Version 1.0



6.4 Workspace step 2: Dashboard builder
                    focusda.app/workspace/dashboard


   F   FocusDA                                                                                                          Workspace History      Plan     Manual


         1   Upload & clean               2   Dashboard                      3     Predict setup         4   Results                5   Predictions



       Attributes                                     Revenue by month

                                                      X: order_date (by month)             Y: revenue         Recommended: Line chart             Export
         order_date          Date



         region               Category



         product              Category



         quantity            Number



         discount            Number



         revenue             Number




                                                          Jan                    Mar               May           Jul              Sep                 Nov
                                                      Change chart: Line | Bar | Area



                                                                      Figure 5:
                                                                             8: Dashboard builder


Element                             Behaviour                                                                                                   PRD

Attribute panel                     All supported columns with type chips. Click to add to X or Y; dates can be grouped by                      FR-10
                                    day, month or year.

Chart canvas                        Shows the recommended chart with a “Recommended” badge.                                                     FR-11

Change chart                        Menu with only chart types that fit the selected data.                                                      FR-12

Saved views                         Tabs for several views in the same session; views are lost when the data expires.                           FR-10

Export                              Image or PDF of the current chart.                                                                          FR-23




                                                                                       Page 15
                                                                                       Page 11
                                                                                                                                   Design Document | Version 1.0



6.5 Workspace step 3: Predict setup
                 focusda.app/workspace/predict


   F   FocusDA                                                                                                           Workspace History         Plan    Manual


        1    Upload & clean             2    Dashboard                    3   Predict setup               4   Results                 5    Predictions



       1. What do you want to predict?                                                        Task detected              Regression (number)

       Label (output)
                                                                                              Value ranges (optional)
        revenue                                                                               From                 To

                                                                                               1                    10
       2. Which attributes should the model use?

             region                                                                            11                   20

             product
                                                                                               21                   30
             quantity

                                                                                                     + Add range
             discount

             order_date           Dates are used in the dashboard only.                       Ranges must not overlap.




                                                                                                                                      Train model

                                                                                                                                  Usually under a minute




                                                                    Figure 6:
                                                                           9: Predict setup


Element                           Behaviour                                                                                                         PRD

Label dropdown                    Lists numeric and category columns; dates are not offered.                                                        FR-13

Input checklist                   The label is removed from the list. Date columns appear greyed out with a note.                                   FR-13

Task badge                        Updates instantly: Regression (number) or Classification (category). A number with 10                             FR-14
                                  or fewer distinct values is classification.

Value ranges                      Shown for regression only. From and To fields with an Add range link; overlapping                                 FR-15
                                  ranges show an error.

Train model                       Starts training with a progress bar and the message “Training your model. This usually                            FR-16
                                  takes under a minute.”




                                                                              Page 16
                                                                              Page 12
                                                                                                                          Design Document | Version 1.0



6.6 Workspace step 4: Results
A real analysis shows only one of the two result panels, depending on the task type. Both are drawn here to
document the layouts.
                focusda.app/workspace/results


   F   FocusDA                                                                                                 Workspace History        Plan      Manual


        1   Upload & clean             2    Dashboard          3   Predict setup              4   Results                    5   Predictions



       Small dataset (84 rows): results may be unreliable.


       Regression result                                                       Classification result

        R-squared                               RMSE                               Accuracy                 Precision 0.86

        0.82                                    Rs. 4,210                          88%                      Recall 0.84




                                                                                                                             Confusion matrix
                                                                                        41                   6               Rows: actual
                                                                                                                             Columns: predicted



                                                                                         4                  33
                                   Actual vs predicted



       Your model and data will be deleted in 2 h 41 min.                                                                        Make predictions




                                 Figure10:
                                 Figure 7: Results
                                           Results(regression
                                                   (regressionand
                                                               andclassification
                                                                   classificationshown
                                                                                  showntogether
                                                                                        togetherfor
                                                                                                 forreference)
                                                                                                     reference)


Element                          Behaviour                                                                                                  PRD

Headline metric                  Accuracy for classification, R-squared for regression, with a one-line explanation.                        FR-20

Classification extras            Confusion matrix with a legend, plus precision and recall.                                                 FR-21

Regression extras                RMSE in rupees or the label’s own units.                                                                   FR-22

Quality warning                  Gold banner for small or unbalanced data.                                                                  Sec. 8

Retention bar                    Navy bar with the time left and a Make predictions button.                                                 FR-25




                                                                   Page 17
                                                                   Page 13
                                                                                                                                  Design Document | Version 1.0



6.7 Workspace step 5: Predictions
                  focusda.app/workspace/predictions


   F   FocusDA                                                                                                           Workspace History       Plan    Manual


        1     Upload & clean             2    Dashboard                 3   Predict setup                  4   Results               5    Predictions



             Single                   Batch                   What-if


       Scenario A                                Scenario B                                 Predicted revenue
       Region                                    Region
                                                                                              Scenario A                         Scenario B
        North                                         North
                                                                                              Rs. 482,000                        Rs. 517,500
       Quantity                                  Quantity

        120                                           120

       Discount                                  Discount

        5%                                            10%                                                      B is Rs. 35,500 higher (+7.4%)


                                                                                            Values shown are examples.




             Compare scenarios                                                                                                            Export chart




                                                              Figure11:
                                                              Figure 8: Predictions,
                                                                        Predictions,What-if
                                                                                     What-iftab
                                                                                             tab


Element                            Behaviour                                                                                                      PRD

Single tab                         One field per input attribute. Category fields are dropdowns with valid values only.                           FR-17
                                   Result card below the form.

Batch tab                          Upload a file with the same input columns; date columns are ignored. Results appear in                         FR-18
                                   a table on screen and the file is not stored.

What-if tab                        Two or more scenarios side by side; a difference line shows the change in amount and                           FR-19
                                   percent.

Range display                      For regression with ranges, each result also shows its range (for example 21–30).                              FR-15

Expired model                      If the retention time has passed, the tab shows “Your model has expired” with a button                         FR-25
                                   to start a new analysis.




                                                                            Page 18
                                                                            Page 14
                                                                                                                          Design Document | Version 1.0



6.8 Plan and upgrade
                   focusda.app/plan


   F     FocusDA                                                                                              Workspace      History       Plan     Manual



         Free                                                  Premium                                   Upgrade steps

         1 analysis per 24 hours                               Rs. 2,999 per month                       1. Pay Rs. 2,999 to the account be

         Data deleted after 3 hours                            3 analyses per 24 hours                   2. Enter the amount, transaction I

         No saved reports                                      Model kept for 24 hours                   3. We review within 24 hours.
                                                               Saved reports and history
         Your current plan                                                                                  Bank: (to be added)
                                                                                                            Account title: (to be added)
                                                                      How to upgrade
                                                                                                            Account no.: (to be added)

                                                                                                         Amount paid (Rs.)

         Usage today                                                                                        2,999

                                                                                     1 of 1 used         Transaction ID

         Next analysis available in 18 h 20 min.
                                                                                                         Name



         Request status

            Pending review         Submitted today. You will get an email when it is approved.
                                                                                                                       Submit for review




                                                                    Figure12:
                                                                    Figure 9: Plan
                                                                              Planand
                                                                                   andupgrade
                                                                                       upgrade


Element                               Behaviour                                                                                               PRD

Plan cards                            Free and Premium with limits from PRD Section 9. Premium card has a gold border.                        Sec. 9

Usage meter                           Shows analyses used and when the next one is available.                                                 Sec. 9

Bank details                          Account details shown here. Placeholders must be replaced before launch.                                Sec. 10

Payment form                          Amount paid, transaction ID, name. Duplicate or empty IDs are rejected with a                           Sec. 10
                                      message.

Request status                        Pending, Approved or Rejected, plus a link to resubmit if rejected.                                     Sec. 10



6.9 History (premium)
Element                               Behaviour                                                                                               PRD

List                                  Saved text reports and past analyses, newest first. Each row shows date, label, task type               Sec. 9
                                      and headline metric.

Detail                                Opens the saved text output. Charts and models are not stored, only text.                               FR-26

Free users                            See “Saved history is a Premium feature” with an upgrade button.                                        Sec. 9

Lapsed premium                        Previously saved items stay readable.                                                                   Sec. 9




                                                                                 Page 19
                                                                                 Page 15
                                                                                                                 Design Document | Version 1.0



6.10 Profile, User manual and Log out
Element                         Behaviour                                                                                      PRD

Profile                         Shows the signup details. Name, organization, job role and phone can be edited; email          FR-4
                                is read-only (proposed).

User manual                     A page with one section per workspace step, written in plain language with                     FR-24
                                screenshots. Linked from the top bar and from each step.

Log out                         Ends the session; data of the current analysis stays until it expires.                         FR-26


6.11 Admin panel
                focusda.app/admin/payments



   Admin                           Payment requests
                                      Pending (3)            Approved                 Rejected
    Payments
                                    User                        Amount           Transaction ID    Submitted          Action
    Users
                                    Ayesha K.                   Rs. 2,999        TXN-48213         Today 10:12         Approve     Reject

    Analytics

                                    Bilal R.                    Rs. 2,999        TXN-48213         Today 10:40         Approve     Reject
                                                                                    Duplicate ID


                                    Sana M.                     Rs. 2,500        TXN-77120         Yesterday           Approve     Reject
                                                                  Amount mismatch




                                     Before approving
                                     Confirm the amount received matches Rs. 2,999.
                                     Check that the transaction ID has not been used before.
                                     Approval upgrades the account and sends an email.




                                                        Figure 10:
                                                               13: Admin, payment requests


Element                         Behaviour                                                                                      PRD

Payment table                   Pending, Approved and Rejected tabs. Columns: user, amount, transaction ID,                    FR-27
                                submitted time, action.

Checks                          Duplicate transaction IDs and amount mismatches are flagged with chips.                        Sec. 10

Approve / Reject                Approve upgrades the account and triggers an email. Reject asks for a short reason in a        FR-27, FR-30
                                dialog.

Users                           Search by email. Actions: Suspend, Downgrade. Both ask for confirmation.                       FR-28

Analytics                       Cards and charts for active users, analyses per day and monthly revenue in Rs.                 FR-29




                                                                         Page 20
                                                                         Page 16
                                                                                                                Design Document | Version 1.0



7. Responsive Design
Breakpoint         Width                           Layout changes

Mobile             under 640 px                    Single column; top bar collapses into a menu; step bar becomes “Step 2 of 5” with
                                                   a progress line; attribute panel becomes a drawer; tables scroll sideways.

Tablet             640 to 1023 px                  Two columns where space allows; attribute panel stays as a drawer.

Desktop            1024 px and above               Full layout as in Section 6.

                     Focus DA                    =                                        Focus DA                     =

                 Step 2 of 5: Dashboard                                            Step 3 of 5: Predict setup
                                                                                   Label
                   order_date      revenue      region
                                                                                    revenue
                  Revenue by month

                                                                                           region

                                                                                           product

                                                                                           quantity

                                                                                           discount


                                                                                        Regression

                                                                                   Value ranges (optional)
                            Change chart                                           From                  To

                                                                                    1                      10
                                Export




                       Continue to prediction                                                       Train model




                                     Figure 11:
                                            14: Mobile layouts (Dashboard and Predict setup)

Mobile rules. Touch targets are at least 44 px. Charts fill the screen width and can be tapped to view full screen.
Forms use the correct keyboard (email, phone, number). The what-if view stacks scenarios vertically. The admin
panel is usable on tablet and desktop; phone support is optional.




                                                              Page 21
                                                              Page 17
                                                                                                         Design Document | Version 1.0



8. Content, Messages and States
8.1 File errors (FR-9)
Problem              Message                                                    Suggested fix shown

Wrong format         This file type is not supported.                           Export your sheet as CSV or Excel (.csv, .xlsx) and
                                                                                try again.

File too large       This file is 14 MB. The limit is 10 MB.                    Remove unused columns or old rows, then upload
                                                                                again.

Too many rows        This file has 61,200 rows. The limit is 50,000.            Keep the most recent 50,000 rows.

Too few rows         Only 32 usable rows were found. At least 50 are            Add more records or remove rows with empty
                     needed.                                                    labels.

No usable label      We could not find a column that is filled in for           Check that your target column has values for most
                     enough rows to predict.                                    rows.

No usable columns    We found no number or category columns.                    Make sure the sheet has a header row and data
                                                                                below it.


8.2 Waiting, warning and limit messages
Situation                           Message

Server waking up                    Waking up the server. The first request can take up to a minute.

Training                            Training your model. This usually takes under a minute.

Small dataset                       Your dataset is small (84 rows). Results may be unreliable.

Unbalanced classes                  One class has far fewer rows than the others. Accuracy may look better than it is.

Free limit reached                  You have used your analysis for today. The next one is available in 18 h 20 min. Premium gives
                                    3 analyses per day.

Retention clock                     Your model and data will be deleted in 2 h 41 min.

Expired data                        Your analysis has expired and its data was deleted. Upload your file again to start a new one.

Payment submitted                   Request received. We review payments within 24 hours.

Payment rejected                    We could not match your payment. Please check the transaction ID and submit again.

Suspended account                   Your account is suspended. Please contact the FocusDA team.


8.3 Emails (FR-30)
Email                Subject line                                            Content

Verification         Verify your email to start using FocusDA                Button with a verification link; link expiry time.

Password reset       Reset your FocusDA password                             Button with a time-limited reset link; ignore note.

Upgrade approved     Your FocusDA Premium is active                          Plan benefits, start date and a link to the workspace.


8.4 Empty states
• No history yet: “Your saved reports will appear here.”
• No payment requests: “Nothing to review right now.”
• No data uploaded: “Upload a CSV or Excel file to begin.”


                                                             Page 22
                                                             Page 18
                                                                                                          Design Document | Version 1.0



9. Accessibility and Usability
Area                  Requirement

Contrast              Text meets 4.5:1 and large text 3:1 against its background.

Colour use            Colour is never the only signal: chips carry text, errors carry icons and words, and chart series are
                      distinguishable by labels or markers.

Keyboard              All actions reachable by keyboard in a logical order; visible gold focus ring; dialogs trap focus and close with
                      Esc.

Labels                Every input has a visible label; icon-only buttons have accessible names; errors are announced to screen
                      readers.

Text size             Body text at least 16 px, nothing below 12 px; users can zoom to 200% without losing content.

Charts                Each chart has a short text summary and its data can be read in a table (recommended).

Motion                Short, subtle transitions; no flashing; respect the reduced-motion setting.

Language              Plain language at about an 8th-grade reading level.


10. Requirements Traceability
PRD requirements                                       Screens

FR-1 to FR-4 Authentication and profile                6.2 Sign up and log in, 6.10 Profile

FR-5 to FR-9 Data input and preparation                6.3 Upload and clean, Section 8.1

FR-10 to FR-12 Descriptive analysis                    6.4 Dashboard builder

FR-13 to FR-16 Predictive analysis                     6.5 Predict setup

FR-17 to FR-19 Predictions                             6.7 Predictions

FR-20 to FR-22 Model evaluation                        6.6 Results

FR-23, FR-24 Export and help                           6.4 Dashboard builder, 6.10 User manual

FR-25, FR-26 Retention and storage                     Retention banner and bar (6.3, 6.6), 6.9 History, Section 8.2

FR-27 to FR-30 Admin and notifications                 6.11 Admin panel, Section 8.3 Emails

NFR-3, NFR-4, NFR-5                                    Section 7 Responsive design, Section 8, loading messages


11. Handoff and Open Design Items
11.1 Deliverables for the development team
• High-fidelity mock-ups of all screens in Section 6 for desktop and mobile (Basit Ali).
• Exported logo files (full colour, white-and-mint, icon only) and icons as SVG.
• A component library or style sheet matching Section 4, with colour and type tokens.
• The user manual text and the email templates in Section 8.




                                                             Page 23
                                                             Page 19
                                                                                             Design Document | Version 1.0



11.2 Open items
Item                                                             Owner                              Needed by

Final bank account details for the upgrade page                  Ghulam Farid                       Before web
                                                                                                    implementation

Confirm password rules and whether the phone number gets         Ghulam Farid, Ahmad Bilal          Before code
validation                                                                                          development

Confirm whether the profile page allows edits                    Ghulam Farid                       Before code
                                                                                                    development

White-and-mint logo version for the navy bar                     Basit Ali                          Before mock-ups

Admin on phones: required or optional                            Team                               Design review


11.3 Design review checklist
• Every screen in Section 6 has a mock-up for desktop and mobile.
• All messages in Section 8 appear in the designs exactly as written.
• Contrast and keyboard checks in Section 9 pass.
• The retention clock is visible on every analysis screen after upload.
• Each PRD requirement in Section 10 can be found on at least one screen.




                                                     Page 24
                                                     Page 20
