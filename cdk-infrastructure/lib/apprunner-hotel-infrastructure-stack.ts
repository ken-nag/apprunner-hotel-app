import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as apprunner from 'aws-cdk-lib/aws-apprunner';
import * as ssm from 'aws-cdk-lib/aws-ssm';

export interface AppRunnerHotelInfrastructureStackProps extends cdk.StackProps {
  /**
   * Hotel name for the application
   * @default 'AWS App Runner Hotel'
   */
  hotelName?: string;
}

export class AppRunnerHotelInfrastructureStack extends cdk.Stack {
  public readonly vpc: ec2.Vpc;
  public readonly databaseCluster: rds.DatabaseCluster;
  public readonly databaseSecret: secretsmanager.Secret;
  public readonly appRunnerServiceSecurityGroup: ec2.SecurityGroup;
  public readonly rdsSecurityGroup: ec2.SecurityGroup;
  public readonly vpcConnector: apprunner.CfnVpcConnector;
  public readonly appRunnerECRAccessRole: iam.Role;
  public readonly appRunnerInstanceRole: iam.Role;

  constructor(scope: Construct, id: string, props?: AppRunnerHotelInfrastructureStackProps) {
    super(scope, id, props);

    const hotelName = props?.hotelName || 'AWS App Runner Hotel';

    // Create VPC with 10.0.0.0/16 CIDR block
    this.vpc = new ec2.Vpc(this, 'AppRunnerHotelAppVPC', {
      ipAddresses: ec2.IpAddresses.cidr('10.0.0.0/16'),
      maxAzs: 3,
      natGateways: 1,
      subnetConfiguration: [
        {
          cidrMask: 24,
          name: 'AppRunnerHotelApp-Public',
          subnetType: ec2.SubnetType.PUBLIC,
        },
        {
          cidrMask: 24,
          name: 'AppRunnerHotelApp-Private',
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
        },
      ],
      enableDnsHostnames: true,
      enableDnsSupport: true,
    });

    // Add name tags to VPC
    cdk.Tags.of(this.vpc).add('Name', 'AppRunnerHotelAppVPC');

    // Tag subnets with proper names
    let publicSubnetIndex = 1;
    let privateSubnetIndex = 1;

    this.vpc.publicSubnets.forEach((subnet) => {
      cdk.Tags.of(subnet).add('Name', `AppRunnerHotelApp-PublicSubnet-${publicSubnetIndex}`);
      publicSubnetIndex++;
    });

    this.vpc.privateSubnets.forEach((subnet) => {
      cdk.Tags.of(subnet).add('Name', `AppRunnerHotelApp-PrivateSubnet-${privateSubnetIndex}`);
      privateSubnetIndex++;
    });

    // Security Group for App Runner Service
    this.appRunnerServiceSecurityGroup = new ec2.SecurityGroup(this, 'AppRunnerServiceSecurityGroup', {
      vpc: this.vpc,
      description: 'Allow egress traffic from AppRunner Service via VPC Connector',
      securityGroupName: 'AppRunnerHotelApp-Service-SG',
      allowAllOutbound: true,
    });

    cdk.Tags.of(this.appRunnerServiceSecurityGroup).add('Name', 'AppRunnerHotelApp-Service-SG');

    // Security Group for RDS Database
    this.rdsSecurityGroup = new ec2.SecurityGroup(this, 'RDSSecurityGroup', {
      vpc: this.vpc,
      description: 'Allow ingress traffic from AppRunner service',
      securityGroupName: 'AppRunnerHotelApp-RDS-SG',
      allowAllOutbound: true,
    });

    cdk.Tags.of(this.rdsSecurityGroup).add('Name', 'AppRunnerHotelApp-RDS-SG');

    // Allow App Runner service to connect to RDS on port 3306
    this.rdsSecurityGroup.addIngressRule(
      this.appRunnerServiceSecurityGroup,
      ec2.Port.tcp(3306),
      'Allow inbound traffic to the DB from AppRunner'
    );

    // Create Secrets Manager secret for database credentials
    this.databaseSecret = new secretsmanager.Secret(this, 'AuroraDBSecret', {
      description: 'This is my rds instance secret',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ username: 'apprunner' }),
        generateStringKey: 'password',
        passwordLength: 32,
        excludeCharacters: '/@"\'\\',
      },
    });

    // Create RDS Aurora MySQL Cluster
    this.databaseCluster = new rds.DatabaseCluster(this, 'AuroraDBCluster', {
      engine: rds.DatabaseClusterEngine.auroraMysql({
        version: rds.AuroraMysqlEngineVersion.VER_2_11_3, // Aurora MySQL 5.7 compatible
      }),
      credentials: rds.Credentials.fromSecret(this.databaseSecret),
      writer: rds.ClusterInstance.provisioned('writer', {
        instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MEDIUM),
        publiclyAccessible: false,
      }),
      vpc: this.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [this.rdsSecurityGroup],
      storageEncrypted: true,
      port: 3306,
      defaultDatabaseName: 'hoteldb',
    });

    cdk.Tags.of(this.databaseCluster).add('Name', 'AppRunnerHotelApp-RDSDBCluster');

    // Enable secret rotation (30 days)
    this.databaseSecret.addRotationSchedule('RotationSchedule', {
      automaticallyAfter: cdk.Duration.days(30),
      hostedRotation: secretsmanager.HostedRotation.mysqlSingleUser(),
    });

    // Attach secret to RDS cluster
    this.databaseSecret.attach(this.databaseCluster);

    // Create App Runner VPC Connector
    this.vpcConnector = new apprunner.CfnVpcConnector(this, 'AppRunnerServiceConnector', {
      subnets: this.vpc.privateSubnets.map(subnet => subnet.subnetId),
      securityGroups: [this.appRunnerServiceSecurityGroup.securityGroupId],
      vpcConnectorName: 'AppRunnerHotelApp-RDS-Connector',
    });

    // Create IAM Role for App Runner ECR Access
    this.appRunnerECRAccessRole = new iam.Role(this, 'AppRunnerECRAccessRole', {
      roleName: `AppRunnerHotelAppECRAccessRole-${this.region}`,
      assumedBy: new iam.ServicePrincipal('build.apprunner.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSAppRunnerServicePolicyForECRAccess'),
      ],
    });

    // Create SSM Parameter for Hotel Name
    const hotelNameParam = new ssm.StringParameter(this, 'HotelNameParam', {
      parameterName: 'hotel_name',
      stringValue: hotelName,
      description: 'App Runner Hotel Name',
    });

    // Create IAM Role for App Runner Instance
    this.appRunnerInstanceRole = new iam.Role(this, 'AppRunnerInstanceRole', {
      roleName: `AppRunnerHotelAppRole-${this.region}`,
      assumedBy: new iam.ServicePrincipal('tasks.apprunner.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('AWSXRayDaemonWriteAccess'),
      ],
    });

    // Add VPC networking permissions policy
    this.appRunnerInstanceRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
        'ec2:CreateNetworkInterface',
        'ec2:DeleteNetworkInterface',
        'ec2:DescribeNetworkInterfaces',
        'ec2:DescribeSecurityGroups',
        'ec2:DescribeSubnets',
        'ec2:DescribeVpcs',
        'ec2:DescribeDhcpOptions',
        'ec2:CreateTags',
      ],
      resources: ['*'],
    }));

    // Add CloudWatch Logs permissions
    this.appRunnerInstanceRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
        'logs:CreateLogGroup',
        'logs:PutRetentionPolicy',
      ],
      resources: [`arn:aws:logs:*:*:log-group:/aws/apprunner/*`],
    }));

    this.appRunnerInstanceRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
        'logs:CreateLogStream',
        'logs:PutLogEvents',
        'logs:DescribeLogStreams',
      ],
      resources: [`arn:aws:logs:*:*:log-group:/aws/apprunner/*:log-stream:*`],
    }));

    // Add EventBridge permissions
    this.appRunnerInstanceRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
        'events:PutRule',
        'events:PutTargets',
        'events:DeleteRule',
        'events:RemoveTargets',
        'events:DescribeRule',
        'events:EnableRule',
        'events:DisableRule',
      ],
      resources: [`arn:aws:events:*:*:rule/AWSAppRunnerManagedRule*`],
    }));

    // Add Secrets Manager access
    this.appRunnerInstanceRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['secretsmanager:GetSecretValue'],
      resources: [this.databaseSecret.secretArn],
    }));

    // Add SSM Parameter access
    this.appRunnerInstanceRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['ssm:GetParameters'],
      resources: [hotelNameParam.parameterArn],
    }));

    // Stack Outputs
    new cdk.CfnOutput(this, 'VpcId', {
      value: this.vpc.vpcId,
      description: 'VPC ID',
      exportName: `${this.stackName}-VpcId`,
    });

    new cdk.CfnOutput(this, 'VpcConnectorArn', {
      value: this.vpcConnector.attrVpcConnectorArn,
      description: 'App Runner VPC Connector ARN',
      exportName: `${this.stackName}-VpcConnectorArn`,
    });

    new cdk.CfnOutput(this, 'DatabaseEndpoint', {
      value: this.databaseCluster.clusterEndpoint.hostname,
      description: 'RDS Aurora Cluster Endpoint',
      exportName: `${this.stackName}-DatabaseEndpoint`,
    });

    new cdk.CfnOutput(this, 'DatabasePort', {
      value: this.databaseCluster.clusterEndpoint.port.toString(),
      description: 'RDS Aurora Cluster Port',
      exportName: `${this.stackName}-DatabasePort`,
    });

    new cdk.CfnOutput(this, 'DatabaseSecretArn', {
      value: this.databaseSecret.secretArn,
      description: 'AWS Secrets Manager secret containing DB credentials',
      exportName: `${this.stackName}-DatabaseSecretArn`,
    });

    new cdk.CfnOutput(this, 'AppRunnerServiceSecurityGroupId', {
      value: this.appRunnerServiceSecurityGroup.securityGroupId,
      description: 'App Runner Service Security Group ID',
      exportName: `${this.stackName}-AppRunnerServiceSecurityGroupId`,
    });

    new cdk.CfnOutput(this, 'RDSSecurityGroupId', {
      value: this.rdsSecurityGroup.securityGroupId,
      description: 'RDS Security Group ID',
      exportName: `${this.stackName}-RDSSecurityGroupId`,
    });

    new cdk.CfnOutput(this, 'AppRunnerECRAccessRoleArn', {
      value: this.appRunnerECRAccessRole.roleArn,
      description: 'App Runner ECR Access Role ARN',
      exportName: `${this.stackName}-AppRunnerECRAccessRoleArn`,
    });

    new cdk.CfnOutput(this, 'AppRunnerInstanceRoleArn', {
      value: this.appRunnerInstanceRole.roleArn,
      description: 'App Runner Instance Role ARN',
      exportName: `${this.stackName}-AppRunnerInstanceRoleArn`,
    });

    new cdk.CfnOutput(this, 'HotelNameParameter', {
      value: hotelNameParam.parameterArn,
      description: 'AWS Parameter Store value containing Hotel\'s name',
      exportName: `${this.stackName}-HotelNameParameter`,
    });
  }
}
