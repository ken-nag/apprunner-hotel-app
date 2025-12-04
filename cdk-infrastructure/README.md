# AppRunner Hotel App - AWS CDK Infrastructure

This project contains the AWS CDK (TypeScript) implementation of the infrastructure for the AppRunner Hotel App. It recreates the infrastructure originally defined in CloudFormation templates (`workshop-infra.yaml` and `base-infra.yaml`).

## Architecture Overview

This CDK stack provisions the following AWS resources:

### Networking
- **VPC** with CIDR block `10.0.0.0/16`
- **3 Public Subnets** across three availability zones (`10.0.0.0/24`, `10.0.1.0/24`, `10.0.2.0/24`)
- **3 Private Subnets** across three availability zones (`10.0.3.0/24`, `10.0.4.0/24`, `10.0.5.0/24`)
- **Internet Gateway** with appropriate route tables for public subnets
- **NAT Gateway** for private subnet internet access
- **Security Groups**:
  - App Runner service security group (allows egress traffic)
  - RDS database security group (allows ingress from App Runner on port 3306)

### Database
- **RDS Aurora MySQL 5.7** database cluster in private subnets
- **Storage encryption** enabled
- Database instance class: `db.t4g.medium`
- Deployed across multiple availability zones for high availability

### Secrets Management
- **AWS Secrets Manager** secret for database credentials
- **Automatic rotation** enabled (30-day rotation schedule)
- Secret attached to the RDS cluster

### App Runner Integration
- **VPC Connector** to allow App Runner service to access resources in the VPC
- **IAM Roles**:
  - ECR Access Role for pulling container images
  - Instance Role for App Runner service execution with permissions for:
    - VPC networking operations
    - CloudWatch Logs
    - EventBridge
    - Secrets Manager access
    - SSM Parameter Store access
    - AWS X-Ray

### Configuration
- **SSM Parameter** for storing the hotel name

## Prerequisites

Before deploying this infrastructure, ensure you have:

1. **Node.js** (version 16.x or later)
2. **AWS CLI** configured with appropriate credentials
3. **AWS CDK CLI** installed globally:
   ```bash
   npm install -g aws-cdk
   ```
4. **Sufficient AWS permissions** to create:
   - VPC and networking resources
   - RDS clusters
   - Secrets Manager secrets
   - IAM roles and policies
   - App Runner resources

## Installation

1. Navigate to the CDK infrastructure directory:
   ```bash
   cd cdk-infrastructure
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Bootstrap your AWS environment (only needed once per account/region):
   ```bash
   cdk bootstrap
   ```

## Configuration

You can customize the hotel name by:

1. **Using CDK context**:
   ```bash
   cdk deploy -c hotelName="My Custom Hotel"
   ```

2. **Using environment variables**:
   ```bash
   export HOTEL_NAME="My Custom Hotel"
   cdk deploy
   ```

3. **Default value**: If not specified, defaults to `"AWS App Runner Hotel"`

## Deployment

### Synthesize CloudFormation Template

To generate the CloudFormation template without deploying:

```bash
npm run synth
```

or

```bash
cdk synth
```

This will output the CloudFormation template to `cdk.out/`.

### Deploy the Stack

To deploy the infrastructure:

```bash
npm run deploy
```

or

```bash
cdk deploy
```

The deployment process will:
1. Create the VPC and networking components
2. Provision the RDS Aurora cluster (this may take 10-15 minutes)
3. Set up security groups and IAM roles
4. Create the VPC Connector for App Runner
5. Configure Secrets Manager with rotation

### View Differences

To see what changes will be made before deployment:

```bash
npm run diff
```

or

```bash
cdk diff
```

## Stack Outputs

After successful deployment, the stack exports the following values:

| Output | Description |
|--------|-------------|
| `VpcId` | VPC ID for the created network |
| `VpcConnectorArn` | ARN of the App Runner VPC Connector |
| `DatabaseEndpoint` | RDS Aurora cluster endpoint hostname |
| `DatabasePort` | RDS Aurora cluster port (3306) |
| `DatabaseSecretArn` | ARN of the Secrets Manager secret containing DB credentials |
| `AppRunnerServiceSecurityGroupId` | Security group ID for App Runner service |
| `RDSSecurityGroupId` | Security group ID for RDS database |
| `AppRunnerECRAccessRoleArn` | ARN of the IAM role for ECR access |
| `AppRunnerInstanceRoleArn` | ARN of the IAM role for App Runner instance |
| `HotelNameParameter` | ARN of the SSM Parameter containing the hotel name |

You can view these outputs in the AWS CloudFormation console or by using:

```bash
aws cloudformation describe-stacks --stack-name AppRunnerHotelInfrastructureStack --query 'Stacks[0].Outputs'
```

## Using the Infrastructure

After deploying this stack, you can use the exported values to configure your App Runner service:

1. **Database Connection**: Use the `DatabaseSecretArn` to retrieve credentials and `DatabaseEndpoint` for the connection string
2. **VPC Integration**: Reference the `VpcConnectorArn` when creating your App Runner service
3. **IAM Roles**: Use the exported role ARNs when configuring the App Runner service
4. **Security Groups**: The security groups are pre-configured to allow App Runner to communicate with RDS

Example App Runner service configuration (using AWS CLI):

```bash
aws apprunner create-service \
  --service-name hotel-app \
  --source-configuration '{"ImageRepository":{"ImageIdentifier":"<your-image>","ImageRepositoryType":"ECR"}}' \
  --instance-configuration "InstanceRoleArn=$(aws cloudformation describe-stacks --stack-name AppRunnerHotelInfrastructureStack --query 'Stacks[0].Outputs[?OutputKey==`AppRunnerInstanceRoleArn`].OutputValue' --output text)" \
  --network-configuration "EgressConfiguration={EgressType=VPC,VpcConnectorArn=$(aws cloudformation describe-stacks --stack-name AppRunnerHotelInfrastructureStack --query 'Stacks[0].Outputs[?OutputKey==`VpcConnectorArn`].OutputValue' --output text)}"
```

## Cleanup

To avoid ongoing charges, destroy the stack when no longer needed:

```bash
npm run destroy
```

or

```bash
cdk destroy
```

**Warning**: This will delete all resources including:
- The RDS database (and all data)
- The VPC and networking components
- Secrets Manager secrets
- IAM roles

Make sure to backup any important data before destroying the stack.

## Cost Considerations

This infrastructure incurs costs for:
- **RDS Aurora MySQL cluster** (primary cost driver)
- **NAT Gateway** (per hour and per GB processed)
- **Secrets Manager** (per secret per month, plus API calls)
- **VPC** (no charge for VPC itself, but NAT Gateway has charges)
- **App Runner VPC Connector** (no additional charge)

To minimize costs in development:
- Stop or delete the RDS cluster when not in use
- Consider using Aurora Serverless v2 for variable workloads
- Use a smaller instance type for testing (e.g., `db.t4g.micro`)

## Customization

### Changing Database Instance Type

Edit `lib/apprunner-hotel-infrastructure-stack.ts`:

```typescript
writer: rds.ClusterInstance.provisioned('writer', {
  instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO), // Changed from MEDIUM
  publiclyAccessible: false,
}),
```

### Changing VPC CIDR

Edit `lib/apprunner-hotel-infrastructure-stack.ts`:

```typescript
this.vpc = new ec2.Vpc(this, 'AppRunnerHotelAppVPC', {
  ipAddresses: ec2.IpAddresses.cidr('10.1.0.0/16'), // Change CIDR block
  // ... rest of configuration
});
```

### Adjusting Secret Rotation Schedule

Edit `lib/apprunner-hotel-infrastructure-stack.ts`:

```typescript
this.databaseSecret.addRotationSchedule('RotationSchedule', {
  automaticallyAfter: cdk.Duration.days(60), // Changed from 30 days
  hostedRotation: secretsmanager.HostedRotation.mysqlSingleUser(),
});
```

## Troubleshooting

### CDK Bootstrap Issues

If you encounter bootstrap errors:
```bash
cdk bootstrap aws://ACCOUNT-NUMBER/REGION
```

### Permission Denied

Ensure your AWS credentials have sufficient permissions:
```bash
aws sts get-caller-identity
```

### RDS Cluster Creation Timeout

RDS cluster creation can take 10-15 minutes. If it times out, check the CloudFormation console for detailed error messages.

### Secret Rotation Lambda Issues

The automatic secret rotation creates a Lambda function. Ensure your VPC has:
- NAT Gateway or VPC endpoints for Lambda to access Secrets Manager
- Proper security group rules

## Additional Resources

- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/latest/guide/home.html)
- [AWS App Runner Documentation](https://docs.aws.amazon.com/apprunner/latest/dg/what-is-apprunner.html)
- [RDS Aurora Documentation](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/CHAP_AuroraOverview.html)
- [AWS Secrets Manager Documentation](https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html)

## Contributing

When modifying this infrastructure:

1. Run `npm run build` to compile TypeScript
2. Run `npm run synth` to generate CloudFormation templates
3. Run `npm run diff` to review changes before deployment
4. Test in a development environment before deploying to production

## License

This code is made available under the MIT-0 license. See the LICENSE file for details.
