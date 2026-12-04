import asyncio
from typing import Any

import boto3
from botocore.config import Config as BotoConfig
from botocore.exceptions import ClientError

from app.core.config import settings


class S3Storage:
    """Thin S3/RustFS adapter for presigned URLs and object existence checks."""

    def __init__(self) -> None:
        boto_config = BotoConfig(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
        )
        common_kwargs = {
            "aws_access_key_id": settings.S3_ACCESS_KEY_ID,
            "aws_secret_access_key": settings.S3_SECRET_ACCESS_KEY,
            "region_name": settings.S3_REGION,
            "config": boto_config,
        }
        self._internal_client = boto3.client(
            "s3",
            endpoint_url=settings.S3_ENDPOINT_URL,
            **common_kwargs,
        )
        public_endpoint = settings.S3_PUBLIC_ENDPOINT_URL or settings.S3_ENDPOINT_URL
        self._public_client = boto3.client(
            "s3",
            endpoint_url=public_endpoint,
            **common_kwargs,
        )

    def generate_presigned_put_url(
        self,
        object_key: str,
        content_type: str,
        expires_in: int = 300,
    ) -> str:
        """Generate a short-lived presigned PUT URL using the public S3 endpoint."""
        return self._public_client.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": settings.S3_BUCKET_NAME,
                "Key": object_key,
                "ContentType": content_type,
            },
            ExpiresIn=expires_in,
        )

    def generate_presigned_get_url(
        self,
        object_key: str,
        expires_in: int = 300,
    ) -> str:
        """Generate a short-lived presigned GET URL using the public S3 endpoint."""
        return self._public_client.generate_presigned_url(
            "get_object",
            Params={
                "Bucket": settings.S3_BUCKET_NAME,
                "Key": object_key,
            },
            ExpiresIn=expires_in,
        )

    def _head_object(self, object_key: str) -> dict[str, Any] | None:
        try:
            return self._internal_client.head_object(
                Bucket=settings.S3_BUCKET_NAME,
                Key=object_key,
            )
        except ClientError as exc:
            code = exc.response.get("Error", {}).get("Code", "")
            if code in {"404", "NoSuchKey", "NotFound"}:
                return None
            raise

    async def get_object_metadata(self, object_key: str) -> dict[str, Any] | None:
        """Return S3/RustFS head_object metadata if the object exists, else None."""
        return await asyncio.to_thread(self._head_object, object_key)

    def download_bytes(self, object_key: str) -> bytes:
        """Download raw object bytes from S3/RustFS using the internal client."""
        response = self._internal_client.get_object(
            Bucket=settings.S3_BUCKET_NAME,
            Key=object_key,
        )
        return response["Body"].read()

    def _delete_object(self, object_key: str) -> None:
        self._internal_client.delete_object(
            Bucket=settings.S3_BUCKET_NAME,
            Key=object_key,
        )

    async def delete_object(self, object_key: str) -> None:
        """Delete a single object from S3/RustFS."""
        await asyncio.to_thread(self._delete_object, object_key)

    def _delete_prefix(self, prefix: str) -> None:
        paginator = self._internal_client.get_paginator("list_objects_v2")
        for page in paginator.paginate(Bucket=settings.S3_BUCKET_NAME, Prefix=prefix):
            contents = page.get("Contents", [])
            if not contents:
                continue
            self._internal_client.delete_objects(
                Bucket=settings.S3_BUCKET_NAME,
                Delete={"Objects": [{"Key": obj["Key"]} for obj in contents]},
            )

    async def delete_prefix(self, prefix: str) -> None:
        """Delete all objects in S3/RustFS matching the given key prefix."""
        await asyncio.to_thread(self._delete_prefix, prefix)
