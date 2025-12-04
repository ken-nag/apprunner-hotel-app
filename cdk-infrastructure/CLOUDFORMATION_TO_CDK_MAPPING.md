# CloudFormation to CDK Mapping

This document maps the resources from the original CloudFormation templates (`workshop-infra.yaml` and `base-infra.yaml`) to their CDK equivalents in the TypeScript implementation.

## Overview

The CDK implementation recreates all essential infrastructure components using higher-level constructs that simplify configuration while maintaining the same architecture.

## Resource Mapping Table

| CloudFormation Resource | CloudFormation Type | CDK Construct/Method | Notes |
|------------------------|---------------------|---------------------|-------|
| `AppRunnerHotelAppVPC` | `AWS::EC2::VPC` | `ec2.Vpc` | CDK's Vpc construct automatically creates subnets, route tables, and routing |
| `PublicSubnet1-3` | `AWS::EC2::Subnet` | `ec2.Vpc.subnetConfiguration` | Automatically created by VPC construct with `PUBLIC` subnet type |
| `PrivateSubnet1-3` | `AWS::EC2::Subnet` | `ec2.Vpc.subnetConfiguration` | Automatically created with `PRIVATE_WITH_EGRESS` subnet type |
| `InternetGateway` | `AWS::EC2::InternetGateway` | Implicit in `ec2.Vpc` | Automatically created and attached for public subnets |
| `GatewayToInternet` | `AWS::EC2::VPCGatewayAttachment` | Implicit in `ec2.Vpc` | Handled automatically |
| `PublicRouteTable` | `AWS::EC2::RouteTable` | Implicit in `ec2.Vpc` | Automatically created for public subnets |
| `PublicRoute` | `AWS::EC2::Route` | Implicit in `ec2.Vpc` | Default route to IGW created automatically |
| `PublicSubnet*RouteTableAssociation` | `AWS::EC2::SubnetRouteTableAssociation` | Implicit in `ec2.Vpc` | Handled automatically |
| `NatGateway` | `AWS::EC2::NatGateway` | `ec2.Vpc.natGateways: 1` | CDK creates NAT Gateway automatically |
| `NatPublicIP` | `AWS::EC2::EIP` | Implicit in NAT Gateway | Automatically allocated |
| `PrivateRouteTable` | `AWS::EC2::RouteTable` | Implicit in `ec2.Vpc` | Automatically created for private subnets |
| `PrivateRoute` | `AWS::EC2::Route` | Implicit in `ec2.Vpc` | Default route to NAT Gateway created automatically |
| `PrivateSubnet*RouteTableAssociation` | `AWS::EC2::SubnetRouteTableAssociation` | Implicit in `ec2.Vpc` | Handled automatically |
| `AppRunnerServiceSecurityGroup` | `AWS::EC2::SecurityGroup` | `ec2.SecurityGroup` | Explicitly created with name and description |
| `RDSSecurityGroup` | `AWS::EC2::SecurityGroup` | `ec2.SecurityGroup` | Explicitly created with name and description |
| `RDSSecurityGroupIngress*` | `AWS::EC2::SecurityGroupIngress` | `securityGroup.addIngressRule()` | Added as method call |
| `RDSSecurityGroupEgress` | `AWS::EC2::SecurityGroupEgress` | `allowAllOutbound: true` | Simplified configuration |
| `AppRunnerServiceSecurityGroupEgress` | `AWS::EC2::SecurityGroupEgress` | `allowAllOutbound: true` | Simplified configuration |
| `AppRunnerServiceConnector` | `AWS::AppRunner::VpcConnector` | `apprunner.CfnVpcConnector` | L1 construct (no L2 available yet) |
| `DBSubnetGroup` | `AWS::RDS::DBSubnetGroup` | Implicit in `rds.DatabaseCluster` | Created automatically from VPC subnets |
| `AuroraDBSecret` | `AWS::SecretsManager::Secret` | `secretsmanager.Secret` | Explicit creation with generation config |
| `SecretRDSInstanceAttachment` | `AWS::SecretsManager::SecretTargetAttachment` | `secret.attach()` | Method call on secret object |
| `AuroraDBCluster` | `AWS::RDS::DBCluster` | `rds.DatabaseCluster` | High-level construct with built-in best practices |
| `AuroraDBFirstInstance` | `AWS::RDS::DBInstance` | `rds.ClusterInstance.provisioned()` | Defined within DatabaseCluster as writer instance |
| Secret Rotation (Transform) | `AWS::SecretsManager-2020-07-23` | `secret.addRotationSchedule()` | Method call with hosted rotation |
| `AppRunnerECRAccessRole` | `AWS::IAM::Role` | `iam.Role` | Explicitly created with service principal |
| `AppRunnerInstanceRole` | `AWS::IAM::Role` | `iam.Role` | Explicitly created with inline policies |
| IAM Policies | Inline in Role | `role.addToPolicy()` | Multiple policy statements added |
| `HotelNameParam` | `AWS::SSM::Parameter` | `ssm.StringParameter` | Explicitly created |
| Stack Outputs | `Outputs:` section | `new cdk.CfnOutput()` | Multiple outputs for key values |

## Key Differences and Improvements

### 1. VPC Configuration

**CloudFormation**: Required explicit definition of every subnet, route table, route, and association.

**CDK**: Uses the high-level `ec2.Vpc` construct that automatically:
- Creates subnets in specified number of AZs
- Sets up route tables and routes
- Configures NAT Gateway(s)
- Associates subnets with route tables

```typescript
// CDK - Simple VPC creation
this.vpc = new ec2.Vpc(this, 'AppRunnerHotelAppVPC', {
  ipAddresses: ec2.IpAddresses.cidr('10.0.0.0/16'),
  maxAzs: 3,
  natGateways: 1,
  subnetConfiguration: [
    { cidrMask: 24, name: 'Public', subnetType: ec2.SubnetType.PUBLIC },
    { cidrMask: 24, name: 'Private', subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
  ],
});
```

### 2. RDS Configuration

**CloudFormation**: Required separate cluster and instance definitions, plus subnet group.

**CDK**: Uses `rds.DatabaseCluster` with:
- Automatic subnet group creation
- Integrated secrets management
- Built-in credentials handling
- Writer instance defined inline

```typescript
// CDK - Simplified RDS setup
this.databaseCluster = new rds.DatabaseCluster(this, 'AuroraDBCluster', {
  engine: rds.DatabaseClusterEngine.auroraMysql({ version: rds.AuroraMysqlEngineVersion.VER_2_11_3 }),
  credentials: rds.Credentials.fromSecret(this.databaseSecret),
  writer: rds.ClusterInstance.provisioned('writer', {
    instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MEDIUM),
  }),
  vpc: this.vpc,
  vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
});
```

### 3. Secrets Management

**CloudFormation**: Used CloudFormation Transform for rotation, separate attachment resource.

**CDK**: Provides method-based rotation configuration:

```typescript
// CDK - Easy rotation setup
this.databaseSecret.addRotationSchedule('RotationSchedule', {
  automaticallyAfter: cdk.Duration.days(30),
  hostedRotation: secretsmanager.HostedRotation.mysqlSingleUser(),
});

// Attach to database
this.databaseSecret.attach(this.databaseCluster);
```

### 4. IAM Policies

**CloudFormation**: Policies defined as YAML/JSON structures within the role.

**CDK**: Uses strongly-typed TypeScript methods:

```typescript
// CDK - Type-safe policy statements
this.appRunnerInstanceRole.addToPolicy(new iam.PolicyStatement({
  effect: iam.Effect.ALLOW,
  actions: ['ec2:CreateNetworkInterface', 'ec2:DeleteNetworkInterface'],
  resources: ['*'],
}));
```

### 5. Security Groups

**CloudFormation**: Separate resources for ingress/egress rules.

**CDK**: Methods for adding rules:

```typescript
// CDK - Method-based rule addition
this.rdsSecurityGroup.addIngressRule(
  this.appRunnerServiceSecurityGroup,
  ec2.Port.tcp(3306),
  'Allow inbound traffic to the DB from AppRunner'
);
```

## CIDR Block Differences

The original CloudFormation templates had different CIDR blocks:

- **workshop-infra.yaml**: `10.0.0.0/16` (used in CDK implementation)
- **base-infra.yaml**: `172.31.0.0/16`

The CDK implementation follows the workshop template with `10.0.0.0/16` as specified in requirements.

## Additional Features in CDK

The CDK implementation includes:

1. **Type Safety**: Compile-time checking of configuration
2. **IntelliSense**: IDE auto-completion for all AWS resources
3. **Reusability**: Stack can be easily extended or composed
4. **Automatic Dependencies**: CDK determines resource dependencies automatically
5. **Cross-Stack References**: Easy export/import of values between stacks
6. **Best Practices**: High-level constructs encode AWS best practices
7. **Testing**: Can write unit tests for infrastructure code

## Resources Not Included

The CDK implementation focuses on core infrastructure. The following from `workshop-infra.yaml` were intentionally excluded:

- **AppRunnerWebACL** (AWS WAF): Workshop-specific, can be added separately
- **Cloud9Instance**: Development tool, not part of production infrastructure
- Additional security group rules specific to workshop environment

These can be easily added by extending the stack if needed.

## Version Compatibility

### Aurora MySQL Version

- **CloudFormation**: Specified as `aurora-mysql` engine version `5.7`
- **CDK**: Uses `rds.AuroraMysqlEngineVersion.VER_2_11_3` (Aurora MySQL 5.7 compatible)

The CDK version is equivalent to the CloudFormation specification and maintains compatibility.

## Deployment Comparison

### CloudFormation Deployment
```bash
aws cloudformation create-stack \
  --stack-name hotel-app-stack \
  --template-body file://workshop-infra.yaml \
  --parameters ParameterKey=HotelName,ParameterValue="My Hotel" \
  --capabilities CAPABILITY_NAMED_IAM
```

### CDK Deployment
```bash
cdk deploy -c hotelName="My Hotel"
```

The CDK deployment is simpler and includes:
- Automatic change set creation
- Interactive approval
- Progress tracking
- Automatic rollback on failure

## Migration Path

To migrate from CloudFormation to CDK:

1. **Deploy CDK stack** with same resources in a new account/region
2. **Verify outputs** match expected values
3. **Test application** with new infrastructure
4. **Update application** to use new endpoints
5. **Decommission** old CloudFormation stack after validation

For in-place migration (advanced):
1. Import existing resources using `cdk import`
2. Gradually transition resources to CDK management
3. Requires careful planning to avoid resource replacement

## Conclusion

The CDK implementation provides a more maintainable, type-safe, and developer-friendly way to manage the same infrastructure. It reduces code verbosity while maintaining full control and adding safety through compile-time checking.
