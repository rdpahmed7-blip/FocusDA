# Predict setup

Tell FocusDA what to predict and what to base it on. It then learns from your past records.

## Choose what to predict

1. Under **Label (output)**, choose the column you want to predict. Our shop chooses revenue.
2. Tick the attributes that could affect it, such as region, product and quantity. **Select all** ticks every one.
3. Click **Train model**. This usually takes under a minute.

![Revenue as the value to predict, with four attributes ticked](setup)

> Untick anything you would not know in advance. For example, you cannot use profit to predict revenue if you only learn the profit after the sale.

## Number or category

FocusDA decides this for you and shows it next to **Task detected**:

- **Regression** predicts a number, such as revenue.
- **Classification** predicts a category, such as new or returning customer. A number column with 10 or fewer different values is also treated as a category.

## Value ranges

You can skip this. When you predict a number, you can add ranges such as 1 to 20,000 and 20,001 to 50,000. Each prediction then shows which range it falls in. Ranges must not overlap.

## Dates

Dates are used in the dashboard only, so you cannot use them to predict.
