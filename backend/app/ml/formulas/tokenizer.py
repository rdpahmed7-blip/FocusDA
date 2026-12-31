from dataclasses import dataclass

from app.ml.formulas.errors import FormulaError

TWO_CHAR_OPS = {"<>", "<=", ">="}
ONE_CHAR_OPS = {"+", "-", "*", "/", "^", "&", "=", "<", ">"}


@dataclass(frozen=True)
class Token:
    kind: str  # NUMBER, STRING, IDENT, OP, LPAREN, RPAREN, COMMA, EOF
    value: str
    position: int


def tokenize(formula: str, *, max_length: int = 500) -> list[Token]:
    """Tokenize a formula string into tokens with 0-based character positions."""
    if not isinstance(formula, str):
        raise FormulaError("#VALUE!", "Formula must be a string.", 0)
    if len(formula) > max_length:
        raise FormulaError("#VALUE!", f"Formula exceeds {max_length} characters.", max_length)

    src = formula.lstrip()
    offset = len(formula) - len(src)
    if src.startswith("="):
        src = src[1:]
        offset += 1
    if not src.strip():
        raise FormulaError("#VALUE!", "Formula cannot be empty.", offset)

    tokens: list[Token] = []
    i = 0
    n = len(src)

    while i < n:
        ch = src[i]
        pos = offset + i

        if ch.isspace():
            i += 1
            continue

        if ch == "(":
            tokens.append(Token("LPAREN", "(", pos))
            i += 1
            continue
        if ch == ")":
            tokens.append(Token("RPAREN", ")", pos))
            i += 1
            continue
        if ch in {",", ";"}:
            tokens.append(Token("COMMA", ch, pos))
            i += 1
            continue

        if i + 1 < n and src[i : i + 2] in TWO_CHAR_OPS:
            tokens.append(Token("OP", src[i : i + 2], pos))
            i += 2
            continue
        if ch in ONE_CHAR_OPS:
            tokens.append(Token("OP", ch, pos))
            i += 1
            continue

        if ch == '"':
            j = i + 1
            chars: list[str] = []
            closed = False
            while j < n:
                if src[j] == '"':
                    if j + 1 < n and src[j + 1] == '"':
                        chars.append('"')
                        j += 2
                    else:
                        closed = True
                        j += 1
                        break
                else:
                    chars.append(src[j])
                    j += 1
            if not closed:
                raise FormulaError("#VALUE!", "Unterminated string literal.", pos)
            tokens.append(Token("STRING", "".join(chars), pos))
            i = j
            continue

        if ch == "[":
            end = src.find("]", i + 1)
            if end == -1:
                raise FormulaError("#VALUE!", "Unterminated column reference '['.", pos)
            col_name = src[i + 1 : end].strip()
            if not col_name:
                raise FormulaError("#REF!", "Empty column reference.", pos)
            tokens.append(Token("IDENT", col_name, pos))
            i = end + 1
            continue

        if ch.isdecimal() or (ch == "." and i + 1 < n and src[i + 1].isdecimal()):
            j = i
            saw_dot = False
            while j < n and (src[j].isdecimal() or (src[j] == "." and not saw_dot)):
                if src[j] == ".":
                    saw_dot = True
                j += 1
            tokens.append(Token("NUMBER", src[i:j], pos))
            i = j
            continue

        if ch.isalpha() or ch == "_":
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] in {"_", ".", "!"}):
                j += 1
            tokens.append(Token("IDENT", src[i:j], pos))
            i = j
            continue

        raise FormulaError("#VALUE!", f"Unexpected character '{ch}'.", pos)

    tokens.append(Token("EOF", "", offset + n))
    return tokens
