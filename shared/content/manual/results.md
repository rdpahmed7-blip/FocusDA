# Results

Check how good the predictions are before you rely on them. FocusDA keeps some of your records aside and tests itself on them.

## If you predicted a number

![The two scores for a number](results)

- **R-squared** is the share of variation explained. Closer to 1 is better. Close to 0 means the attributes you chose say little about the result.
- **RMSE** is the typical size of error, in the same unit as your column. In the picture, predictions are usually off by about Rs. 4,842.

The **Actual vs predicted** chart shows the same thing. The closer the dots are to the dashed line, the better the predictions.

## If you predicted a category

- **Accuracy** is the share of correct predictions. 80% means 8 out of 10 were right.
- **Precision** tells you how often a predicted category is right.
- **Recall** tells you how much of each category is found.

The **Confusion matrix** shows where the mistakes are. Each row is the real category, and each column is the predicted one.

## If the scores are low

1. Go back to **Predict setup** and tick attributes that matter more.
2. Train again. This uses tokens again.
3. If the scores are still low, upload a file with more records.

A gold message appears if you have few rows, or if one category is much rarer than the others. Be careful with the results when you see it.
