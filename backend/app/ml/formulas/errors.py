from typing import Literal

FormulaErrorCode = Literal["#N/A", "#VALUE!", "#DIV/0!", "#REF!", "#NAME?"]


class FormulaError(Exception):
    """Structured formula error carrying Excel-style error code and character position."""

    def __init__(self, code: FormulaErrorCode, message: str, position: int = 0) -> None:
        super().__init__(f"{code} at position {position}: {message}")
        self.code = code
        self.message = message
        self.position = position
