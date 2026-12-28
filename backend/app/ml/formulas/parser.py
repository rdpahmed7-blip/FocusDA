from dataclasses import dataclass

from app.ml.formulas.errors import FormulaError
from app.ml.formulas.tokenizer import Token


@dataclass(frozen=True)
class NumberNode:
    value: float
    position: int


@dataclass(frozen=True)
class StringNode:
    value: str
    position: int


@dataclass(frozen=True)
class BoolNode:
    value: bool
    position: int


@dataclass(frozen=True)
class IdentNode:
    name: str
    position: int


@dataclass(frozen=True)
class UnaryOpNode:
    op: str
    operand: "ASTNode"
    position: int


@dataclass(frozen=True)
class BinOpNode:
    op: str
    left: "ASTNode"
    right: "ASTNode"
    position: int


@dataclass(frozen=True)
class CallNode:
    name: str
    args: tuple["ASTNode", ...]
    position: int


ASTNode = NumberNode | StringNode | BoolNode | IdentNode | UnaryOpNode | BinOpNode | CallNode

BINDING_POWER: dict[str, tuple[int, int]] = {
    "=": (10, 11),
    "<>": (10, 11),
    "<": (10, 11),
    "<=": (10, 11),
    ">": (10, 11),
    ">=": (10, 11),
    "&": (20, 21),
    "+": (30, 31),
    "-": (30, 31),
    "*": (40, 41),
    "/": (40, 41),
    "^": (51, 50),  # Right-associative
}
PREFIX_BP = 45


class _PrattParser:
    def __init__(
        self,
        tokens: list[Token],
        *,
        max_nesting_levels: int = 20,
        max_calls: int = 200,
    ) -> None:
        self.tokens = tokens
        self.pos = 0
        self.max_nesting_levels = max_nesting_levels
        self.max_calls = max_calls
        self.call_count = 0

    def peek(self) -> Token:
        return self.tokens[self.pos]

    def advance(self) -> Token:
        tok = self.tokens[self.pos]
        self.pos += 1
        return tok

    def parse(self) -> ASTNode:
        node = self._expr(0, depth=0)
        if self.peek().kind != "EOF":
            tok = self.peek()
            raise FormulaError("#VALUE!", f"Unexpected token '{tok.value}'.", tok.position)
        return node

    def _expr(self, min_bp: int, *, depth: int) -> ASTNode:
        if depth > self.max_nesting_levels:
            tok = self.peek()
            raise FormulaError(
                "#VALUE!",
                f"Nesting exceeds {self.max_nesting_levels} levels.",
                tok.position,
            )

        tok = self.advance()
        left: ASTNode

        if tok.kind == "NUMBER":
            left = NumberNode(float(tok.value), tok.position)
        elif tok.kind == "STRING":
            left = StringNode(tok.value, tok.position)
        elif tok.kind == "IDENT":
            upper = tok.value.upper()
            if self.peek().kind == "LPAREN":
                self.call_count += 1
                if self.call_count > self.max_calls:
                    raise FormulaError(
                        "#VALUE!",
                        f"Function calls exceed {self.max_calls}.",
                        tok.position,
                    )
                self.advance()  # consume '('
                args: list[ASTNode] = []
                if self.peek().kind != "RPAREN":
                    while True:
                        args.append(self._expr(0, depth=depth + 1))
                        if self.peek().kind == "COMMA":
                            self.advance()
                            if self.peek().kind == "RPAREN":
                                raise FormulaError(
                                    "#VALUE!", "Missing argument after comma.", self.peek().position
                                )
                        else:
                            break
                if self.peek().kind != "RPAREN":
                    raise FormulaError("#VALUE!", "Expected closing ')'.", self.peek().position)
                self.advance()
                left = CallNode(upper, tuple(args), tok.position)
            elif upper == "TRUE":
                left = BoolNode(True, tok.position)
            elif upper == "FALSE":
                left = BoolNode(False, tok.position)
            else:
                left = IdentNode(tok.value, tok.position)
        elif tok.kind == "OP" and tok.value in {"+", "-"}:
            operand = self._expr(PREFIX_BP, depth=depth + 1)
            left = UnaryOpNode(tok.value, operand, tok.position)
        elif tok.kind == "LPAREN":
            left = self._expr(0, depth=depth + 1)
            if self.peek().kind != "RPAREN":
                raise FormulaError("#VALUE!", "Expected closing ')'.", self.peek().position)
            self.advance()
        else:
            raise FormulaError("#VALUE!", f"Unexpected token '{tok.value}'.", tok.position)

        while True:
            op_tok = self.peek()
            if op_tok.kind != "OP" or op_tok.value not in BINDING_POWER:
                break
            l_bp, r_bp = BINDING_POWER[op_tok.value]
            if l_bp < min_bp:
                break
            self.advance()
            right = self._expr(r_bp, depth=depth + 1)
            left = BinOpNode(op_tok.value, left, right, op_tok.position)

        return left


def parse_tokens(
    tokens: list[Token],
    *,
    max_nesting_levels: int = 20,
    max_calls: int = 200,
) -> ASTNode:
    """Parse tokens into an AST using Pratt parsing."""
    return _PrattParser(
        tokens,
        max_nesting_levels=max_nesting_levels,
        max_calls=max_calls,
    ).parse()
