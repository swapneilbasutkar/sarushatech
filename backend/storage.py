"""File storage on any S3-compatible service: Cloudflare R2, AWS S3, Backblaze B2, MinIO...

Needs S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY. S3_ENDPOINT_URL is required for
anything except AWS (for R2: https://<account-id>.r2.cloudflarestorage.com). S3_REGION
defaults to "auto", which R2 expects; use your bucket's region on AWS.
The bucket can stay private: files are served through the backend's /api/media route."""

import os
from functools import lru_cache

import boto3
from botocore.exceptions import BotoCoreError, ClientError

APP_NAME = "sarusha-technologies"


class StorageError(Exception):
    pass


@lru_cache(maxsize=1)
def _s3():
    if not os.environ.get("S3_BUCKET"):
        raise StorageError("S3_BUCKET is not set")
    return boto3.client(
        "s3",
        endpoint_url=os.environ.get("S3_ENDPOINT_URL") or None,
        region_name=os.environ.get("S3_REGION") or "auto",
        aws_access_key_id=os.environ.get("S3_ACCESS_KEY_ID"),
        aws_secret_access_key=os.environ.get("S3_SECRET_ACCESS_KEY"),
    )


def put_object(path: str, data: bytes, content_type: str) -> dict:
    try:
        _s3().put_object(Bucket=os.environ["S3_BUCKET"], Key=path, Body=data, ContentType=content_type)
    except (BotoCoreError, ClientError) as exc:
        raise StorageError(str(exc)) from exc
    return {"path": path, "size": len(data)}


def get_object(path: str) -> tuple[bytes, str]:
    try:
        obj = _s3().get_object(Bucket=os.environ["S3_BUCKET"], Key=path)
        return obj["Body"].read(), obj.get("ContentType", "application/octet-stream")
    except (BotoCoreError, ClientError) as exc:
        raise StorageError(str(exc)) from exc
