# CloudFormation vs CDK Outputs Comparison

This document compares the outputs from the original CloudFormation templates with the CDK implementation.

## Original CloudFormation Outputs

### base-infra.yaml & workshop-infra.yaml

```yaml
Outputs:
  DBSecret:
    Description: AWS Secrets Manager secret containing DB credentials
    Value: !Ref AuroraDBSecret
  HotelName:
    Description: AWS Paramter Store value containing Hotel's name
    Value: !Sub arn:${AWS::Partition}:ssm:${AWS::Region}:${AWS::AccountId}:parameter/${HotelNameParam}
```

## CDK Stack Outputs

The CDK implementation provides significantly more outputs for better integration:

```typescript
Outputs:
  VpcId:
    Description: VPC ID
    Export: AppRunnerHotelInfrastructureStack-VpcId
    
  VpcConnectorArn:
    Description: App Runner VPC Connector ARN
    Export: AppRunnerHotelInfrastructureStack-VpcConnectorArn
    
  DatabaseEndpoint:
    Description: RDS Aurora Cluster Endpoint
    Export: AppRunnerHotelInfrastructureStack-DatabaseEndpoint
    
  DatabasePort:
    Description: RDS Aurora Cluster Port
    Export: AppRunnerHotelInfrastructureStack-DatabasePort
    
  DatabaseSecretArn:
    Description: AWS Secrets Manager secret containing DB credentials
    Export: AppRunnerHotelInfrastructureStack-DatabaseSecretArn
    
  AppRunnerServiceSecurityGroupId:
    Description: App Runner Service Security Group ID
    Export: AppRunnerHotelInfrastructureStack-AppRunnerServiceSecurityGroupId
    
  RDSSecurityGroupId:
    Description: RDS Security Group ID
    Export: AppRunnerHotelInfrastructureStack-RDSSecurityGroupId
    
  AppRunnerECRAccessRoleArn:
    Description: App Runner ECR Access Role ARN
    Export: AppRunnerHotelInfrastructureStack-AppRunnerECRAccessRoleArn
    
  AppRunnerInstanceRoleArn:
    Description: App Runner Instance Role ARN
    Export: AppRunnerHotelInfrastructureStack-AppRunnerInstanceRoleArn
    
  HotelNameParameter:
    Description: AWS Parameter Store value containing Hotel's name
    Export: AppRunnerHotelInfrastructureStack-HotelNameParameter
```

## Comparison Matrix

| Output | CloudFormation | CDK | Notes |
|--------|---------------|-----|-------|
| Database Secret ARN | ✅ DBSecret | ✅ DatabaseSecretArn | Same functionality |
| Hotel Name Parameter | ✅ HotelName | ✅ HotelNameParameter | Same functionality |
| VPC ID | ❌ | ✅ VpcId | **New** - Useful for cross-stack references |
| VPC Connector ARN | ❌ | ✅ VpcConnectorArn | **New** - Required for App Runner service creation |
| Database Endpoint | ❌ | ✅ DatabaseEndpoint | **New** - Direct access to RDS endpoint |
| Database Port | ❌ | ✅ DatabasePort | **New** - Explicit port number |
| Service Security Group | ❌ | ✅ AppRunnerServiceSecurityGroupId | **New** - For security group modifications |
| RDS Security Group | ❌ | ✅ RDSSecurityGroupId | **New** - For security group modifications |
| ECR Access Role ARN | ❌ | ✅ AppRunnerECRAccessRoleArn | **New** - Required for App Runner service |
| Instance Role ARN | ❌ | ✅ AppRunnerInstanceRoleArn | **New** - Required for App Runner service |

## Benefits of Additional Outputs

### 1. VPC ID
**Use Case**: Reference the VPC in other stacks or when creating additional resources
```bash
VPC_ID=$(aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs[?OutputKey==`VpcId`].OutputValue' \
  --output text)
```

### 2. VPC Connector ARN
**Use Case**: Required when creating the App Runner service
```bash
VPC_CONNECTOR_ARN=$(aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs[?OutputKey==`VpcConnectorArn`].OutputValue' \
  --output text)
```

### 3. Database Endpoint & Port
**Use Case**: Configure application connection string
```bash
DB_ENDPOINT=$(aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs[?OutputKey==`DatabaseEndpoint`].OutputValue' \
  --output text)

DB_PORT=$(aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs[?OutputKey==`DatabasePort`].OutputValue' \
  --output text)

# Connection string example
CONNECTION_STRING="mysql://$DB_ENDPOINT:$DB_PORT/hoteldb"
```

### 4. Security Group IDs
**Use Case**: Add additional ingress/egress rules if needed
```bash
SG_ID=$(aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs[?OutputKey==`AppRunnerServiceSecurityGroupId`].OutputValue' \
  --output text)

# Add additional rule
aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp \
  --port 443 \
  --cidr 10.0.0.0/16
```

### 5. IAM Role ARNs
**Use Case**: Reference roles when creating App Runner service
```bash
INSTANCE_ROLE_ARN=$(aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs[?OutputKey==`AppRunnerInstanceRoleArn`].OutputValue' \
  --output text)

ECR_ROLE_ARN=$(aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs[?OutputKey==`AppRunnerECRAccessRoleArn`].OutputValue' \
  --output text)
```

## Cross-Stack References

All outputs are exported with a stack-prefixed name, enabling cross-stack references:

```typescript
// In another CDK stack
import { Fn } from 'aws-cdk-lib';

const vpcId = Fn.importValue('AppRunnerHotelInfrastructureStack-VpcId');
const databaseEndpoint = Fn.importValue('AppRunnerHotelInfrastructureStack-DatabaseEndpoint');
```

## Retrieving All Outputs

### Using AWS CLI
```bash
aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs' \
  --output table
```

### Using CDK
```bash
# After deployment, outputs are automatically displayed
cdk deploy

# Or query specific output
aws cloudformation describe-stacks \
  --stack-name AppRunnerHotelInfrastructureStack \
  --query 'Stacks[0].Outputs[?OutputKey==`VpcConnectorArn`].OutputValue' \
  --output text
```

### Using AWS Console
1. Navigate to CloudFormation console
2. Select the stack: `AppRunnerHotelInfrastructureStack`
3. Click on the "Outputs" tab
4. Copy the required values

## Example: Complete App Runner Service Creation

Using all the CDK outputs to create an App Runner service:

```bash
#!/bin/bash

# Get all required values
STACK_NAME="AppRunnerHotelInfrastructureStack"

VPC_CONNECTOR_ARN=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`VpcConnectorArn`].OutputValue' \
  --output text)

INSTANCE_ROLE_ARN=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`AppRunnerInstanceRoleArn`].OutputValue' \
  --output text)

ECR_ROLE_ARN=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`AppRunnerECRAccessRoleArn`].OutputValue' \
  --output text)

DB_SECRET_ARN=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --query 'Stacks[0].Outputs[?OutputKey==`DatabaseSecretArn`].OutputValue' \
  --output text)

# Create App Runner service
aws apprunner create-service \
  --service-name hotel-app \
  --source-configuration '{
    "ImageRepository": {
      "ImageIdentifier": "123456789012.dkr.ecr.us-east-1.amazonaws.com/hotel-app:latest",
      "ImageRepositoryType": "ECR",
      "ImageConfiguration": {
        "Port": "8080",
        "RuntimeEnvironmentSecrets": {
          "DB_SECRET": "'$DB_SECRET_ARN'"
        }
      }
    },
    "AutoDeploymentsEnabled": true,
    "AuthenticationConfiguration": {
      "AccessRoleArn": "'$ECR_ROLE_ARN'"
    }
  }' \
  --instance-configuration '{
    "Cpu": "1 vCPU",
    "Memory": "2 GB",
    "InstanceRoleArn": "'$INSTANCE_ROLE_ARN'"
  }' \
  --network-configuration '{
    "EgressConfiguration": {
      "EgressType": "VPC",
      "VpcConnectorArn": "'$VPC_CONNECTOR_ARN'"
    }
  }'
```

## Summary

The CDK implementation provides **10 outputs** compared to the CloudFormation's **2 outputs**, offering:

✅ **Better Integration** - All necessary values for App Runner service creation  
✅ **Improved Debugging** - Direct access to endpoints and resource IDs  
✅ **Enhanced Automation** - Easy scripting with available values  
✅ **Cross-Stack References** - Exported values for use in other stacks  
✅ **Complete Documentation** - Each output includes clear description  

This makes the CDK implementation more production-ready and easier to integrate with other services and automation workflows.
