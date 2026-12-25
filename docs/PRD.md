                       From Hindsight to Foresight.



            PRODUCT REQUIREMENTS DOCUMENT
                    FocusDA: Web-Based Virtual Data Analyst
                           Version 1.0 | December 2026
                         Machine Learning Course Project
                      BS Data Science, Fall 2026, Section DE2


Team Member                        Role

Basit Ali                          UI/UX Designer & QA Lead

Ahmad Bilal                        Lead Developer

M. Abdullah Mirza                  ML Engineer

Ghulam Farid                       Product Manager

M. Zohaib                          Requirements & Deployment Engineer
                                                                  Product Requirements Document | Version 1.0



Table of Contents

1. Introduction and Product Overview . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

2. Problem Statement . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3

3. Vision and Objectives . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 4

4. Users, Roles and Use Scenario . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 4

5. Product Scope . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 5

6. User Journey . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 6

7. Functional Requirements . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 6

8. Machine Learning Approach . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 9

9. Plans, Limits and Data Retention . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 10

10. Premium Upgrade Workflow . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 10

11. Admin Panel and Notifications . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 11

12. Non-Functional Requirements . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 11

13. System Architecture and Technology . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 11

14. Success Criteria . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 12

15. Risks and Mitigation . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 12

16. Team and Delivery Plan . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 13




                                                  Page 2
                                                                       Product Requirements Document | Version 1.0



1. Introduction and Product Overview
FocusDA is a web-based virtual data analyst. A user uploads a labeled spreadsheet and receives two
results without writing any code: a descriptive dashboard that explains what has happened in the data,
and a trained predictive model that estimates what is likely to happen for new cases. The product
handles the technical steps (cleaning, problem-type detection, model training and evaluation) while the
user decides which business questions to study.

1.1 Purpose of this Document
This document defines what FocusDA version 1.0 must do, the limits within which it operates and how its
success is judged. It is the shared reference for design, development, testing, deployment and project
review.

1.2 Key Terms
 Term                      Meaning

 Dataset                   The table in the uploaded file, with rows as records and columns as attributes.

 Attribute                 A column of the dataset, such as region, quantity or monthly revenue.

 Date column               A column holding calendar dates, such as order date. Used only in descriptive
                           analysis.

 Label (output)            The attribute the user wants to predict.

 Input attributes          The attributes used to predict the label.

 Regression                Prediction of a number, such as revenue in rupees.

 Classification            Prediction of a category, such as whether a customer will return (Yes or No).

 Analysis                  The processing of one uploaded file, including its dashboard and model.



2. Problem Statement
Managers and business users often hold valuable labeled data, such as sales orders, customer records or
operating figures, but lack the coding and statistics skills needed to use it. As a result:

• Decisions wait. Each new question depends on the availability of an analyst.
• Tools do not fit the audience. Machine learning tools are built mainly for specialists, not
   decision-makers.
• Data stays under-used. Spreadsheets are used for record keeping rather than for finding drivers and
   predicting outcomes.

FocusDA addresses this gap with a guided, plain-language path from a spreadsheet to charts and
predictions.




                                                    Page 3
                                                                           Product Requirements Document | Version 1.0



3. Vision and Objectives
Vision: From Hindsight to Foresight.

 No.         Objective                  What it means in practice

 1           No-code analysis           Descriptive and predictive analysis through menus, selections and forms
                                        only.

 2           Automation                 Automatic cleaning, regression or classification detection and model
                                        selection.

 3           User control               The user chooses which attributes to study, compare and predict.

 4           Transparent quality        Every model is reported with standard evaluation metrics.

 5           Low-cost launch            Free infrastructure at launch with a clear path to scale.

 6           Sustainability             A simple premium plan that supports continued operation.



4. Users, Roles and Use Scenario
 Role                    Description                                   Main abilities

 Free user               Non-technical manager or business user on     Upload, explore, train a model, predict and
                         the basic plan.                               export charts within free limits.

 Premium user            The same type of user, paying Rs. 2,999       Higher daily limit, longer model retention
                         per month.                                    and saved history.

 Admin                   Team member responsible for operating         Verify payments, manage users and view
                         the product.                                  usage and revenue.


4.1 Example Scenario
A sales manager uploads a file of past orders. The manager selects monthly revenue (Rs.) as the label and
order attributes, such as product category, region, quantity and discount, as inputs. FocusDA cleans the
file, reports what changed, and helps build a dashboard showing how revenue varies across these
attributes. It then trains a model, shows its R2 and RMSE, and estimates revenue for planned orders from
the values entered by the manager. The order date is used on the dashboard to show revenue trends by
month, but not by the model. What-if scenarios let the manager compare, for example, two discount levels
side by side.




                                                         Page 4
                                                                    Product Requirements Document | Version 1.0



5. Product Scope

5.1 Included in Version 1.0
 Area                   Included capability

 Data                   CSV and Excel upload, automatic column detection and cleaning, cleaning report.

 Analysis               User-driven dashboard including date-based trends, chart recommendation, regression
                        and classification.

 Prediction             Single, batch and what-if predictions.

 Accounts               Email-based authentication, free and premium plans.

 Operations             Manual payment verification and admin panel.

 Output and help        Chart export and user manual.


5.2 Excluded from Version 1.0
• Database and Google Sheets connectors.
• Selection of algorithms by the user.
• Date columns in predictive analysis (no date-based forecasting).
• Free-text columns.
• Google sign-in and guest mode.
• In-app notifications and dark mode.
• Export of cleaned data, prediction CSV files or full reports.
• Feature-importance views and plain-language model explanations.
• Onboarding tour, user-facing sample dataset and tooltips.




                                                    Page 5
                                                                            Product Requirements Document | Version 1.0



6. User Journey
The product follows one guided sequence. Each stage must be completed before the next becomes
available.


           1. Sign up                                 2. Upload file                          3. Clean data
         and verify email                             CSV or Excel                            review report




        4. Build dashboard                            5. Select label                          6. Detect task
           pick attributes                              and inputs                           regression / class.




          7. Train model                                8. Predict                              9. Export
           view metrics                            single, batch, what-if                     image or PDF


                                             Figure 1: End-to-end user journey

1. The user signs up with email and password and verifies the email address.
2. The user uploads a CSV or Excel file.
3. The system detects attributes, cleans the data and shows a cleaning report.
4. The user builds dashboard views by picking attributes; the system recommends a chart, which the
   user can change.
5. The user selects the label and the input attributes.
6. The system decides between regression and classification. For regression, the user may set value
   ranges.
7. The system trains one best-fit model and shows its metrics.
8. The user makes single, batch or what-if predictions.
9. The user exports charts as images or PDF.


7. Functional Requirements

7.1 Authentication and Profile
Accounts protect each user’s work and connect it to the correct plan.

 ID          Requirement                           Details and acceptance behaviour

 FR-1        Sign up and log in with email         Each email address can hold one account. Incorrect login details
             and password.                         produce a clear message.




                                                          Page 6
                                                                        Product Requirements Document | Version 1.0


 ID        Requirement                         Details and acceptance behaviour

 FR-2      Email verification is required      A verification link is emailed at signup. Unverified accounts
           before use.                         cannot upload or analyse data.

 FR-3      Password reset by email.            The user requests a time-limited reset link and sets a new
                                               password.

 FR-4      Signup collects profile             Name, email, password, phone number, organization and job role
           information.                        are collected. The phone number is stored for contact and is not
                                               verified in version 1.0.


7.2 Data Input and Preparation
Data preparation is automatic, and every change is visible to the user.

 ID        Requirement                         Details and acceptance behaviour

 FR-5      Accept CSV and Excel files          Maximum 10 MB and 50,000 rows for all users.
           only.

 FR-6      Handle numeric, categorical and     Date columns are used only in descriptive analysis. Free-text
           date columns.                       columns are excluded and listed in the report.

 FR-7      Auto-detect columns and             Column names and data types are identified on upload and
           attributes.                         displayed to the user.

 FR-8      Clean data automatically and        Duplicate rows are removed; missing numbers are filled with the
           show a report.                      median and missing categories with the most frequent value; rows
                                               with a missing label are dropped from model training; missing
                                               dates are not filled and are left out of date-based charts only;
                                               extreme numeric outliers are identified by the interquartile range
                                               rule. The report lists every change and count.

 FR-9      Handle bad files helpfully.         Wrong format, no usable label, fewer than 50 usable rows or
                                               excess size produce a clear error with a suggested fix.


7.3 Descriptive Analysis
The dashboard answers questions about what the data shows.

 ID        Requirement                         Details and acceptance behaviour

 FR-10     User chooses attributes to relate   The user builds views from any supported columns, including
           or compare.                         dates, which can be grouped by day, month or year.

 FR-11     System recommends the best          One numeric: histogram. One categorical: bar chart. Two numeric:
           chart.                              scatter plot. Category with number: grouped bar or box plot. Two
                                               categories: stacked bar chart. Date with number: line chart.

 FR-12     User can change the chart type.     Only chart types suited to the selected data are offered.




                                                      Page 7
                                                                         Product Requirements Document | Version 1.0


7.4 Predictive Analysis
The user states what to predict; FocusDA handles the modelling.

 ID        Requirement                          Details and acceptance behaviour

 FR-13     Select one label and one or more     The label cannot also be an input. Date columns cannot be selected
           inputs.                              as the label or as an input.

 FR-14     Auto-detect the task type.           A categorical label, or a numeric label with 10 or fewer distinct
                                                values, is treated as classification; otherwise it is regression.

 FR-15     User-defined value ranges for        For example 1–10, 11–20 and 21–30. Ranges must not overlap.
           regression.                          The model still predicts a number, which is also shown within its
                                                range.

 FR-16     Train one best-fit model             Candidate models are compared by cross-validation and the best is
           automatically.                       kept. Users do not choose algorithms.


7.5 Predictions
Predictions are available while the trained model is retained.

 ID        Requirement                          Details and acceptance behaviour

 FR-17     Single prediction through a          The form contains one field per input attribute, with valid category
           form.                                choices.

 FR-18     Batch predictions from an            The file must contain the same input columns; any date columns
           uploaded file.                       are ignored. Results are shown on screen and the file is not stored.

 FR-19     What-if scenarios.                   The user changes inputs and compares predicted outcomes side by
                                                side.


7.6 Model Evaluation
Metrics are calculated on data not used for training.

 ID        Requirement                          Details and acceptance behaviour

 FR-20     Show the headline metric.            Accuracy for classification or R2 for regression.

 FR-21     Additional classification metrics.   Confusion matrix, precision and recall.

 FR-22     Additional regression metric.        Root mean squared error (RMSE) in the units of the label.


7.7 Export and Help
Users can take charts with them and find guidance while working.

 ID        Requirement                          Details and acceptance behaviour

 FR-23     Export dashboard charts.             Charts can be downloaded as images or PDF.




                                                       Page 8
                                                                            Product Requirements Document | Version 1.0


 ID           Requirement                        Details and acceptance behaviour

 FR-24        Provide a user manual.             The manual is available alongside the dashboard and covers each
                                                 step of the journey.



8. Machine Learning Approach
The modelling pipeline is automated so that results are consistent and a non-specialist does not need to
make technical choices.

 Stage                      Processing

 Preparation                Apply cleaning rules; remove date columns; encode categorical inputs; scale numeric
                            inputs where the model requires it.

 Data split                 Use 80% of records for training and hold out 20% for testing. Preparation steps are
                            fitted on training data only, to avoid leakage.

 Candidate models           Linear regression (regression) or logistic regression (classification), decision tree,
                            random forest and K-nearest neighbours.

 Selection                  Compare candidates with cross-validation on the training data and keep the best
                            performer.

 Evaluation                 Report metrics on the held-out test data.


 Metric                      Task                    How to read it

 Accuracy                    Classification          Share of all predictions that are correct.

 Precision                   Classification          Of the cases predicted as a class, the share that truly belong to
                                                     it.

 Recall                      Classification          Of the cases truly in a class, the share the model finds.

 Confusion matrix            Classification          Table of actual against predicted classes.

 R2                          Regression              Share of variation in the label explained by the model; closer to
                                                     1 is better.

 RMSE                        Regression              Typical size of the prediction error, giving more weight to
                                                     large errors; lower is better.

When a dataset is small or its classes are unbalanced, FocusDA displays a warning that the results may be
unreliable.




                                                         Page 9
                                                                           Product Requirements Document | Version 1.0



9. Plans, Limits and Data Retention
 Feature                         Free                               Premium (Rs. 2,999 per month)

 Analyses                        1 analysis (1 file) per 24 hours   Up to 3 analyses per 24 hours, each with its
                                                                    own model

 Temporary data and model        Deleted after 3 hours              Kept for 24 hours

 Saved results                   None                               Text outputs and reports saved permanently,
                                                                    with analysis history

 Upload limit                    10 MB, 50,000 rows                 10 MB, 50,000 rows


 ID              Requirement

 FR-25           A scheduled cleanup job deletes expired data and models. Expired items become inaccessible
                 immediately.

 FR-26           Original uploaded files are never stored. Only the processed data needed for an active analysis is
                 held temporarily. Only text outputs are saved long term, and only for premium users.

Subscription expiry: when a premium subscription lapses, the account returns to free-plan limits.
Previously saved text outputs remain available to read.


10. Premium Upgrade Workflow
Payments are verified manually in version 1.0, which avoids the need for a payment gateway.

1. The user opens the upgrade page, which lists the bank account details and the monthly price of Rs.
   2,999.
2. The user pays by bank transfer or any digital wallet.
3. The user submits the paid amount, transaction ID and name.
4. The admin checks the payment and approves or rejects the request within 24 hours.
5. On approval, the account is upgraded and an email alert is sent.

The system flags duplicate transaction IDs, and the admin confirms that the amount received matches the
price before approval.




                                                         Page 10
                                                                              Product Requirements Document | Version 1.0



11. Admin Panel and Notifications
ID          Requirement                            Details

FR-27       Review payment requests.               View pending requests and approve or reject each one.

FR-28       Manage users.                          Suspend or downgrade accounts.

FR-29       View analytics.                        Usage and revenue figures.

FR-30       Email notifications only.              Verification, password reset and upgrade approval. No in-app
                                                   notifications, deletion warnings or limit reminders.



12. Non-Functional Requirements
ID            Area                Requirement

NFR-1         Cost                Run on free-tier infrastructure at launch, upgradeable later.

NFR-2         Privacy             No original uploads stored; retention rules enforced by plan.

NFR-3         Devices             Responsive on desktop and mobile.

NFR-4         Usability           Plain-language labels suitable for non-technical users.

NFR-5         Performance         The free-tier API may take about one minute to wake after being idle; the
                                  interface shows a loading message.

NFR-6         Security            HTTPS, hashed passwords, per-user data access and admin-only access to
                                  admin routes.

NFR-7         Scalability         Hosting, database and model libraries can be replaced later without redesign.



13. System Architecture and Technology

                                                    React Frontend
                                              Plotly.js, Render Static Site




           Supabase                               FastAPI Backend                                 ML Engine
        Auth and Postgres                        Render Web Service                            pandas, scikit-learn




                                        Figure 2: High-level system architecture




                                                        Page 11
                                                                         Product Requirements Document | Version 1.0


 Layer                    Choice                       Responsibility

 Frontend                 React, Plotly.js             Screens, forms, interactive charts and export.

 Backend                  FastAPI (Python)             Upload validation, plan limits, predictions and admin
                                                       functions.

 Data and ML              pandas, scikit-learn         Cleaning, model training and evaluation.

 Auth and database        Supabase                     Accounts, profiles, payment requests and saved text
                                                       outputs.

 Hosting                  Render                       Static Site for the frontend and Web Service for the API.

 Source control           GitHub                       Code repository from which Render deploys.



14. Success Criteria
Version 1.0 is successful when all three of the following criteria are met.

 Criterion              Target                                   How it is measured

 Model quality          Accuracy or R2 of at least 0.70          Tested on the team’s internal reference dataset.

 Speed                  Analysis completes within 60             Maximum-size file on an already running server,
                        seconds                                  excluding wake-up time.

 Usability              At least 4 of 5 test users succeed       Users go from upload to prediction without help.



15. Risks and Mitigation
 Risk                     Impact                                        Mitigation

 Short model lifetime     Predictions are unavailable after 3 hours     State the expiry time clearly on the analysis
                          (free) or 24 hours (premium).                 screen.

 Payment fraud            Invalid upgrades through false or reused      Flag duplicates and verify receipt before
                          transaction IDs.                              approval.

 Over-aggressive          Valid rare cases may be removed as            Report every change so the user can judge
 cleaning                 outliers.                                     its effect.

 Server cold start        Slow first response.                          Show loading status and wake the API
                                                                        before demonstrations.

 Weak datasets            Small or unbalanced data gives poor           Display data-quality warnings with the
                          models.                                       metrics.

 Free-tier limits         Large files may strain memory or              Enforce upload limits, test maximum-size
                          processing time.                              files and upgrade hosting when needed.




                                                      Page 12
                                                               Product Requirements Document | Version 1.0



16. Team and Delivery Plan
 No.    Team Member                      Role

 1      Basit Ali                        UI/UX Designer & QA Lead

 2      Ahmad Bilal                      Lead Developer

 3      M. Abdullah Mirza                ML Engineer

 4      Ghulam Farid                     Product Manager

 5      M. Zohaib                        Requirements & Deployment Engineer

Each activity must be completed within 2 working days of receiving the completion signal from its
prerequisite activity.

 No.    Activity                                 Owners

 1      Product Requirements Document            Ghulam Farid, M. Zohaib

 2      UI and design document                   Basit Ali, Ghulam Farid

 3      Code development                         Ahmad Bilal, M. Abdullah Mirza

 4      Localhost testing                        Basit Ali, Ahmad Bilal, M. Abdullah Mirza

 5      Web implementation and hosting           Ahmad Bilal, M. Zohaib

 6      Final testing                            Ahmad Bilal, M. Abdullah Mirza, M. Zohaib

 7      Product Profile Document                 Basit Ali, Ghulam Farid

 8      Slides and ML code file                  Basit Ali, M. Abdullah Mirza

 9      Full project review                      All members




                                             Page 13
