import pytest

from scripts.seed_admins import parse_admin_emails


def test_parse_admin_emails_requires_six_unique() -> None:
    valid = "a@x.com, B@x.com, c@x.com, d@x.com, e@x.com, f@x.com"
    assert parse_admin_emails(valid) == [
        "a@x.com",
        "b@x.com",
        "c@x.com",
        "d@x.com",
        "e@x.com",
        "f@x.com",
    ]
    with pytest.raises(ValueError):
        parse_admin_emails(None)
    with pytest.raises(ValueError):
        parse_admin_emails("a@x.com, b@x.com")
    with pytest.raises(ValueError):
        parse_admin_emails("a@x.com, a@x.com, c@x.com, d@x.com, e@x.com, f@x.com")
