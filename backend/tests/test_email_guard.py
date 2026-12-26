import pytest
from email_guard import _assert_safe_email


@pytest.mark.parametrize("html", [
    "<p>Plain text</p>",
    '<a href="mailto:a@example.com">Reply</a> <a href="tel:+911234567890">Call</a> <a href="#top">Up</a>',
    '<a href="https://www.sarushatech.com/x">sarushatech.com</a>',
    '<a href="https://sarushatech.com">Visit our site</a> <img src="https://sarushatech.com/a.png">',
    '<a href="https://notbit.ly/x">x</a>',
])
def test_safe_email_passes(html):
    _assert_safe_email("Subject", html)


@pytest.mark.parametrize("html, reason", [
    ("<form></form>", "forms"),
    ('<INPUT name="x">', "forms"),
    ("<p>Please send your PASSWORD</p>", "credentials"),
    ('<a href="http://example.com">x</a>', "absolute https"),
    ('<img src="/logo.png">', "absolute https"),
    ('<a href="javascript:alert(1)">x</a>', "absolute https"),
    ('<a href="https://bit.ly/x">x</a>', "Shortened"),
    ('<a href="https://sub.bit.ly/x">x</a>', "Shortened"),
    ('<a href="https://192.168.0.1/x">x</a>', "numeric-host"),
    ('<a href="https://[::1]/x">x</a>', "numeric-host"),
    ('<a href="https://xn--pple-43d.com">x</a>', "numeric-host"),
    ('<a href="https://bank.com@evil.example">x</a>', "credential-bearing"),
    ('<a href="https://evil.example">bank.com</a>', "does not match"),
    ('<a href="https://evil.example">b<b>ank</b>.com</a>', "does not match"),
    ('<a href="https://bank.com.evil.example">bank.com</a>', "does not match"),
])
def test_unsafe_email_is_refused(html, reason):
    with pytest.raises(ValueError, match=reason):
        _assert_safe_email("Subject", html)


def test_subject_is_checked_too():
    with pytest.raises(ValueError, match="credentials"):
        _assert_safe_email("Confirm your bank details", "<p>Hi</p>")
