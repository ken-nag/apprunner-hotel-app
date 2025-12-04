#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { AppRunnerHotelInfrastructureStack } from '../lib/apprunner-hotel-infrastructure-stack';

const app = new cdk.App();

// Get configuration from context or environment variables
const hotelName = app.node.tryGetContext('hotelName') || process.env.HOTEL_NAME || 'AWS App Runner Hotel';

new AppRunnerHotelInfrastructureStack(app, 'AppRunnerHotelInfrastructureStack', {
  hotelName: hotelName,
  
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },

  description: 'AWS CDK infrastructure stack for AppRunner Hotel App including VPC, RDS Aurora, Secrets Manager, and App Runner resources',

  tags: {
    Application: 'AppRunnerHotelApp',
    ManagedBy: 'CDK',
  },
});
