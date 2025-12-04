# Quick Start Guide

## 1. Install Dependencies

```bash
cd cdk-infrastructure
npm install
```

## 2. Bootstrap CDK (First Time Only)

```bash
# Bootstrap your AWS account for CDK (only needed once per account/region)
cdk bootstrap
```

## 3. Preview Infrastructure

```bash
# Generate CloudFormation template (no deployment)
npm run synth

# Or use CDK directly
cdk synth
```

## 4. Deploy Infrastructure

```bash
# Deploy with default hotel name
npm run deploy

# Or with custom hotel name
cdk deploy -c hotelName="My Custom Hotel"

# Or using environment variable
export HOTEL_NAME="My Custom Hotel"
cdk deploy
```

## 5. View Outputs

After deployment, note the output values:
- VPC ID
- Database Endpoint
- Database Secret ARN
- VPC Connector ARN
- IAM Role ARNs

## 6. Use with App Runner

Use the output values to configure your App Runner service:

```bash
# Example: Get the VPC Connector ARN
VPC_CONNECTOR_ARN=$(aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs[?OutputKey==`VpcConnectorArn`].OutputValue' \
  --output text)

# Example: Get the Database Secret ARN
DB_SECRET_ARN=$(aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs[?OutputKey==`DatabaseSecretArn`].OutputValue' \
  --output text)

echo "VPC Connector: $VPC_CONNECTOR_ARN"
echo "Database Secret: $DB_SECRET_ARN"
```

## 7. Cleanup

```bash
# Destroy all infrastructure
npm run destroy

# Or
cdk destroy
```

## Common Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install dependencies |
| `npm run build` | Compile TypeScript to JavaScript |
| `npm run watch` | Watch for changes and compile |
| `npm run synth` | Generate CloudFormation template |
| `npm run deploy` | Deploy infrastructure to AWS |
| `npm run diff` | Compare deployed stack with current state |
| `npm run destroy` | Delete all infrastructure |
| `cdk doctor` | Check CDK environment |
| `cdk ls` | List all stacks in the app |

## Estimated Deployment Time

- Initial deployment: 15-20 minutes (RDS cluster creation is the longest)
- Updates: 5-10 minutes (depends on resources changed)

## Cost Estimate

- Development: ~$100-150/month
- Production: Varies based on usage and instance sizes

See README.md for detailed cost breakdown.

## Troubleshooting

### Error: "Need to perform AWS calls"
```bash
# Ensure AWS credentials are configured
aws sts get-caller-identity
```

### Error: "This stack uses assets"
```bash
# Run bootstrap
cdk bootstrap
```

### Error: "No stacks match"
```bash
# Check stack name
cdk ls
```

## Next Steps

1. ✅ Deploy infrastructure
2. 📝 Note output values
3. 🚀 Create App Runner service
4. 🔗 Connect application to database
5. 🧪 Test application
6. 📊 Monitor with CloudWatch

For detailed documentation, see [README.md](./README.md).
