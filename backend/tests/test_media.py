import pytest

PATH = "sarusha-technologies/products/servers/abc.pdf"


@pytest.fixture
def add_file(mongo, s3):
    def add(**overrides):
        mongo.files.insert_one({"storage_path": PATH, "public": True, "is_deleted": False,
                                "content_type": "application/pdf", "original_filename": "R760 specs.pdf", **overrides})
        s3.objects["test-bucket", PATH] = {"Body": b"file-bytes", "ContentType": "text/html"}
    return add


def test_pdf_is_served_inline_with_its_original_name(client, add_file):
    add_file()
    response = client.get(f"/api/media/{PATH}")
    assert response.status_code == 200
    assert response.content == b"file-bytes"
    assert response.headers["content-type"] == "application/pdf"  # from our record, not from storage
    assert response.headers["cache-control"] == "public, max-age=86400"
    assert response.headers["content-disposition"] == 'inline; filename="R760 specs.pdf"'


@pytest.mark.parametrize("original, served", [
    ('a"; evil="\r\nX-Bad: 1.pdf', "a evilX-Bad 1.pdf"), ("规格", "spec-sheet.pdf"), (None, "spec-sheet.pdf"),
], ids=["header-injection", "non-ascii", "missing"])
def test_pdf_name_is_sanitised(client, add_file, original, served):
    add_file(original_filename=original)
    response = client.get(f"/api/media/{PATH}")
    assert response.headers["content-disposition"] == f'inline; filename="{served}"'
    assert "x-bad" not in response.headers


def test_image_has_no_content_disposition(client, add_file):
    add_file(content_type="image/webp", original_filename="front.webp")
    response = client.get(f"/api/media/{PATH}")
    assert response.headers["content-type"] == "image/webp"
    assert "content-disposition" not in response.headers


@pytest.mark.parametrize("state", [{"storage_path": "some/other/file.pdf"}, {"is_deleted": True}, {"public": False}],
                         ids=["unrecorded", "deleted", "not-public"])
def test_unavailable_file_is_404_without_touching_storage(client, add_file, s3, state):
    add_file(**state)
    assert client.get(f"/api/media/{PATH}").status_code == 404
    assert s3.calls == []


def test_storage_failure_is_502(client, add_file, s3):
    add_file()
    s3.fail = True
    response = client.get(f"/api/media/{PATH}")
    assert response.status_code == 502
    assert "SlowDown" not in response.text
