# Upload and clean

Add your file here. FocusDA tidies the data for you and tells you what it changed.

## Upload your file

1. Click **Browse files** and choose your file, or drag the file into the box.
2. Wait a moment while the file is read and cleaned.

![The upload box, with the chosen file named at the bottom](upload)

The file must be:

- CSV or Excel (.csv or .xlsx)
- no larger than 10 MB
- between 50 and 50,000 rows

## Read the cleaning report

The report counts everything that was changed or found. A zero means there was nothing to fix.

![The cleaning report](report)

- **Duplicate rows removed:** rows that appeared more than once.
- **Missing numbers filled (median):** empty number cells, filled with the middle value of that column.
- **Missing categories filled:** empty text cells that were filled in.
- **Outliers flagged (IQR rule):** unusually high or low numbers. They are counted, not removed.
- **Dates left empty:** missing dates. They are never guessed.

When you are happy with the report, click **Continue to dashboard**.

## If your file is not accepted

- **Wrong file type:** save it as CSV or Excel and try again.
- **Too large:** delete columns you do not need, or old rows.
- **Too many rows:** keep the most recent 50,000.
- **Too few rows:** add more records. At least 50 are needed.

> We do not keep your original file. The cleaned data is deleted after 3 hours on Free, or 24 hours on Premium.
