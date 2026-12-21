#!/bin/bash

set -e

export AWS_PROFILE=transitmatters
export AWS_REGION=us-east-1
export AWS_DEFAULT_REGION=us-east-1
export AWS_PAGER=""

PRODUCTION=false
CI=false

# Argument parsing
# pass "-p" flag to deploy to production
# pass "-c" flag if deploying with CI

while getopts "pc" opt; do
    case $opt in
        p)
            PRODUCTION=true
            ;;
        c)
            CI=true
            ;;
  esac
done


$PRODUCTION && ENV_SUFFIX=""                                    || ENV_SUFFIX="-beta"
$PRODUCTION && CHALICE_STAGE="production"                       || CHALICE_STAGE="beta"
$PRODUCTION && STACK_NAME="ntt"                                 || STACK_NAME="ntt-beta"
$PRODUCTION && ENV_TAG="prod"                                   || ENV_TAG="beta"

$PRODUCTION && FRONTEND_ZONE="traintracker.transitmatters.org"  || FRONTEND_ZONE="labs.transitmatters.org"
$PRODUCTION && FRONTEND_CERT_ARN="$TM_NTT_CERT_ARN"             || FRONTEND_CERT_ARN="$TM_LABS_WILDCARD_CERT_ARN"
$PRODUCTION && FRONTEND_DOMAIN_PREFIX=""                        || FRONTEND_DOMAIN_PREFIX="ntt-beta."

BACKEND_ZONE="labs.transitmatters.org"
BACKEND_CERT_ARN="$TM_LABS_WILDCARD_CERT_ARN"
$PRODUCTION && BACKEND_DOMAIN_PREFIX="traintracker-api."        || BACKEND_DOMAIN_PREFIX="ntt-api-beta."

BACKEND_BUCKET=ntt-backend$ENV_SUFFIX
FRONTEND_HOSTNAME=$FRONTEND_DOMAIN_PREFIX$FRONTEND_ZONE # Must match in .chalice/config.json!
BACKEND_HOSTNAME=$BACKEND_DOMAIN_PREFIX$BACKEND_ZONE # Must match in .chalice/config.json!


# Ensure required secrets are set
if [[ -z "$DD_API_KEY" ]]; then
    echo "Must provide DD_API_KEY in environment to deploy" 1>&2
    exit 1
fi

if [[ -z "$MBTA_V3_API_KEY" ]]; then
    echo "Must provide MBTA_V3_API_KEY in environment to deploy" 1>&2
    exit 1
fi

# Fetch repository tags
# Run unshallow if deploying in CI

if $CI; then
    git fetch --unshallow --tags
else
    git fetch --tags
fi

# Identify the version and commit of the current deploy
GIT_VERSION=`git describe --tags --always`
GIT_SHA=`git rev-parse HEAD`
export GIT_ABR_VERSION=`git describe --tags --abbrev=0`
echo "Deploying version $GIT_VERSION | $GIT_SHA"

# Adding some datadog tags to get better data
DD_TAGS="git.commit.sha:$GIT_SHA,git.repository_url:github.com/transitmatters/new-train-tracker"

# Datadog RUM is beta only, so prod builds never get the RUM IDs
if $PRODUCTION; then
    DD_RUM_APPLICATION_ID=""
    DD_RUM_CLIENT_TOKEN=""
elif [[ -z "$DD_RUM_APPLICATION_ID" || -z "$DD_RUM_CLIENT_TOKEN" ]]; then
    echo "DD_RUM_APPLICATION_ID or DD_RUM_CLIENT_TOKEN not set; beta will deploy without RUM" 1>&2
fi

DD_RUM_APPLICATION_ID=$DD_RUM_APPLICATION_ID \
DD_RUM_CLIENT_TOKEN=$DD_RUM_CLIENT_TOKEN \
    npm run build

echo "Deploying Train Tracker CloudFormation stack from $HOSTNAME..."
echo "View stack log here: https://$AWS_REGION.console.aws.amazon.com/cloudformation/home?region=$AWS_REGION"

pushd server/ > /dev/null
uv export --no-hashes --output-file requirements.txt
uv run chalice package --stage $CHALICE_STAGE --merge-template cloudformation.json cfn/
aws cloudformation package --template-file cfn/sam.json --s3-bucket $BACKEND_BUCKET --output-template-file cfn/packaged.yaml
aws cloudformation deploy --stack-name $STACK_NAME \
    --template-file cfn/packaged.yaml \
    --capabilities CAPABILITY_NAMED_IAM \
    --tags service=new-train-tracker env=$ENV_TAG team=tm-labs \
    --no-fail-on-empty-changeset \
    --parameter-overrides \
    TMFrontendHostname=$FRONTEND_HOSTNAME \
    TMFrontendZone=$FRONTEND_ZONE \
    TMFrontendCertArn=$FRONTEND_CERT_ARN \
    TMBackendCertArn=$BACKEND_CERT_ARN \
    TMBackendHostname=$BACKEND_HOSTNAME \
    TMBackendZone=$BACKEND_ZONE \
    MbtaV3ApiKey=$MBTA_V3_API_KEY \
    DDApiKey=$DD_API_KEY \
    GitVersion=$GIT_VERSION \
    DDTags=$DD_TAGS

popd > /dev/null

# Vite puts a content hash in every filename under assets/, so browsers can keep those forever
aws s3 sync dist/assets/ "s3://$FRONTEND_HOSTNAME/assets/" \
  --cache-control "public, max-age=31536000, immutable"
# Files copied from public/ (manifest.json, images/) keep the same name when they change, so cache them briefly.
# The invalidation below clears CloudFront but can't reach browser caches.
aws s3 sync dist/ "s3://$FRONTEND_HOSTNAME" \
  --exclude "assets/*" --exclude "index.html" \
  --cache-control "public, max-age=3600"
# Upload index.html last, so it never points at assets that aren't there yet
aws s3 cp dist/index.html "s3://$FRONTEND_HOSTNAME/index.html" \
  --cache-control "no-cache, must-revalidate"

# Grab the cloudfront ID and invalidate its cache
CLOUDFRONT_ID=$(aws cloudfront list-distributions --query "DistributionList.Items[?Aliases.Items!=null] | [?contains(Aliases.Items, '$FRONTEND_HOSTNAME')].Id | [0]" --output text)
aws cloudfront create-invalidation --distribution-id $CLOUDFRONT_ID --paths "/*"

# Drop cached API responses (stops/routes are cached for days) so backend changes are live immediately
BACKEND_CLOUDFRONT_ID=$(aws cloudfront list-distributions --query "DistributionList.Items[?Aliases.Items!=null] | [?contains(Aliases.Items, '$BACKEND_HOSTNAME')].Id | [0]" --output text)
aws cloudfront create-invalidation --distribution-id $BACKEND_CLOUDFRONT_ID --paths "/*"
