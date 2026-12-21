"""Tests for chalicelib/s3.py -- the thin wrapper around the boto3 client."""

import zlib

from botocore.stub import Stubber

import chalicelib.s3 as s3


def test_upload_passes_headers_through_to_put_object():
    # Stubber also validates the argument names against the real S3 API.
    with Stubber(s3.s3) as stub:
        stub.add_response(
            "put_object",
            {},
            {
                "Bucket": s3.BUCKET,
                "Key": "a.json",
                "Body": "{}",
                "CacheControl": "public, max-age=60",
                "ContentType": "application/json",
            },
        )
        s3.upload("a.json", "{}", compress=False, CacheControl="public, max-age=60", ContentType="application/json")
        stub.assert_no_pending_responses()


def test_upload_compresses_and_sends_no_headers_by_default():
    with Stubber(s3.s3) as stub:
        stub.add_response("put_object", {}, {"Bucket": s3.BUCKET, "Key": "a", "Body": zlib.compress(b"data")})
        s3.upload("a", b"data")
        stub.assert_no_pending_responses()
