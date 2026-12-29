from app.ml.models.forest import RandomForestModel
from app.ml.models.knn import KNNModel
from app.ml.models.linear import LinearRegressionModel
from app.ml.models.logistic import LogisticRegressionModel
from app.ml.models.tree import DecisionTreeModel
from app.ml.preprocess import register_pipeline_step

for _cls in (
    LinearRegressionModel,
    LogisticRegressionModel,
    DecisionTreeModel,
    RandomForestModel,
    KNNModel,
):
    register_pipeline_step(_cls.__name__, _cls)

__all__ = [
    "DecisionTreeModel",
    "KNNModel",
    "LinearRegressionModel",
    "LogisticRegressionModel",
    "RandomForestModel",
]
