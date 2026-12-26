import pytest
from storage import StorageError, get_object, put_object


def test_round_trip(s3):
    assert put_object("a/b.png", b"bytes", "image/png") == {"path": "a/b.png", "size": 5}
    assert get_object("a/b.png") == (b"bytes", "image/png")


def test_client_uses_the_configured_endpoint_and_credentials(s3):
    put_object("a", b"", "text/plain")
    assert s3.options == {"endpoint_url": "https://s3.invalid", "region_name": "auto",
                          "aws_access_key_id": "test-s3-id", "aws_secret_access_key": "test-s3-secret"}


def test_blank_endpoint_means_aws(s3, monkeypatch):
    monkeypatch.setenv("S3_ENDPOINT_URL", "")
    monkeypatch.setenv("S3_REGION", "ap-south-1")
    put_object("a", b"", "text/plain")
    assert s3.options["endpoint_url"] is None
    assert s3.options["region_name"] == "ap-south-1"


def test_s3_errors_become_storage_errors(s3):
    with pytest.raises(StorageError, match="NoSuchKey"):
        get_object("missing")
    s3.fail = True
    with pytest.raises(StorageError, match="SlowDown"):
        put_object("a", b"", "text/plain")


def test_unconfigured_bucket_is_a_storage_error(s3, monkeypatch):
    monkeypatch.delenv("S3_BUCKET")
    with pytest.raises(StorageError, match="S3_BUCKET"):
        put_object("a", b"", "text/plain")
    with pytest.raises(StorageError, match="S3_BUCKET"):
        get_object("a")
    assert s3.calls == []
